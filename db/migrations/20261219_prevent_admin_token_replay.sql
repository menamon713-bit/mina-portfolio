-- Prevent replay of signed admin database tokens.
-- Apply to the production branch only after the security-audit branch tests pass.
-- A nonce is claimed once per database transaction so multiple RLS checks inside
-- the same transaction continue to work, while a replay in a later transaction fails.

CREATE TABLE IF NOT EXISTS private.admin_token_nonces (
    nonce text PRIMARY KEY CHECK (nonce ~ '^[a-f0-9]{64}$'),
    transaction_id bigint NOT NULL,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE private.admin_token_nonces ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.admin_token_nonces FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE private.admin_token_nonces
FROM PUBLIC, anonymous, authenticated, mash_app_runtime;

CREATE INDEX IF NOT EXISTS admin_token_nonces_expires_at_idx
ON private.admin_token_nonces (expires_at);

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'private', 'pg_temp'
AS $function$
DECLARE
    token_value text;
    expiry_text text;
    nonce_text text;
    signature_text text;
    payload_text text;
    expiry_value bigint;
    current_epoch bigint;
    secret_value bytea;
    expected_signature bytea;
    received_signature bytea;
    difference_value integer := 0;
    transaction_id_value bigint;
    claimed_transaction_id bigint;
    i integer;
BEGIN
    token_value := current_setting('app.admin_token', true);

    IF token_value IS NULL OR length(token_value) > 160 THEN
        RETURN false;
    END IF;

    IF token_value !~ '^[0-9]{1,12}[.][a-f0-9]{64}[.][a-f0-9]{64}$' THEN
        RETURN false;
    END IF;

    expiry_text := split_part(token_value, '.', 1);
    nonce_text := split_part(token_value, '.', 2);
    signature_text := split_part(token_value, '.', 3);
    expiry_value := expiry_text::bigint;

    current_epoch := floor(extract(epoch FROM clock_timestamp()))::bigint;

    IF expiry_value <= current_epoch OR expiry_value > current_epoch + 150 THEN
        RETURN false;
    END IF;

    SELECT hmac_secret
      INTO secret_value
      FROM private.admin_security
     WHERE id IS TRUE;

    IF NOT FOUND OR secret_value IS NULL THEN
        RETURN false;
    END IF;

    payload_text := expiry_text || '.' || nonce_text;

    expected_signature := public.hmac(
        convert_to(payload_text, 'UTF8'),
        secret_value,
        'sha256'
    );

    received_signature := decode(signature_text, 'hex');

    FOR i IN 0..31 LOOP
        difference_value := difference_value |
            (get_byte(expected_signature, i) # get_byte(received_signature, i));
    END LOOP;

    IF difference_value <> 0 THEN
        RETURN false;
    END IF;

    transaction_id_value := txid_current();

    INSERT INTO private.admin_token_nonces (nonce, transaction_id, expires_at)
    VALUES (nonce_text, transaction_id_value, to_timestamp(expiry_value))
    ON CONFLICT (nonce) DO NOTHING;

    SELECT transaction_id
      INTO claimed_transaction_id
      FROM private.admin_token_nonces
     WHERE nonce = nonce_text;

    IF claimed_transaction_id IS DISTINCT FROM transaction_id_value THEN
        RETURN false;
    END IF;

    -- Opportunistic cleanup keeps expired nonce records bounded.
    IF mod(transaction_id_value, 128) = 0 THEN
        DELETE FROM private.admin_token_nonces
         WHERE expires_at < clock_timestamp() - interval '5 minutes';
    END IF;

    RETURN true;

EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$function$;
