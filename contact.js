(function () {
  "use strict";

  const form = document.getElementById("contactForm");
  const status = document.getElementById("contactStatus");
  const submitButton = document.getElementById("contactSubmit");
  const html = document.documentElement;

  if (!form || !status || !submitButton) return;

  const MAX_LENGTHS = {
    name: 100,
    email: 254,
    phone: 32,
    subject: 200,
    message: 5000
  };

  const REQUEST_TIMEOUT = 15000;

  const messages = {
    ar: {
      nameRequired: "اكتب اسمك.",
      nameLong: "الاسم طويل جدًا.",
      emailRequired: "اكتب بريدك الإلكتروني.",
      emailInvalid: "البريد الإلكتروني غير صحيح.",
      phoneRequired: "اكتب رقم هاتفك.",
      phoneInvalid: "اكتب رقم هاتف صحيحًا مع مفتاح الدولة عند الحاجة.",
      subjectLong: "عنوان الرسالة طويل جدًا.",
      messageShort: "الرسالة يجب ألا تقل عن 10 أحرف.",
      messageLong: "الرسالة طويلة جدًا.",
      loading: "جارٍ إرسال رسالتك...",
      sending: "جارٍ الإرسال...",
      success: "تم إرسال رسالتك بنجاح.",
      tooMany: "تم إرسال طلبات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.",
      unavailable: "خدمة الإرسال غير متاحة مؤقتًا. حاول لاحقًا.",
      timeout: "استغرق الاتصال وقتًا طويلًا. حاول مرة أخرى.",
      connection: "تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.",
      failed: "تعذر إرسال الرسالة. حاول مرة أخرى.",
      submit: "إرسال الرسالة"
    },

    en: {
      nameRequired: "Please enter your name.",
      nameLong: "Your name is too long.",
      emailRequired: "Please enter your email address.",
      emailInvalid: "Please enter a valid email address.",
      phoneRequired: "Please enter your phone number.",
      phoneInvalid: "Please enter a valid phone number, including the country code when needed.",
      subjectLong: "The subject is too long.",
      messageShort: "Your message must contain at least 10 characters.",
      messageLong: "Your message is too long.",
      loading: "Sending your message...",
      sending: "Sending...",
      success: "Your message was sent successfully.",
      tooMany: "Too many requests. Please wait and try again.",
      unavailable: "The sending service is temporarily unavailable. Try again later.",
      timeout: "The request timed out. Please try again.",
      connection: "Could not connect to the server. Check your internet connection.",
      failed: "Could not send your message. Please try again.",
      submit: "Send Message"
    }
  };

  let isSubmitting = false;
  let originalButtonText = submitButton.textContent.trim();

  function getLanguage() {
    return html.lang === "en" ? "en" : "ar";
  }

  function t(key) {
    return messages[getLanguage()][key];
  }

  function showStatus(message, type) {
    status.textContent = message;

    status.classList.remove(
      "error",
      "loading",
      "success"
    );

    status.classList.add(type);
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
  }

  function getField(name) {
    const field = form.elements.namedItem(name);

    return field && typeof field.value === "string"
      ? field.value.trim()
      : "";
  }

  function validateForm(data) {
    if (!data.name) {
      return t("nameRequired");
    }

    if (data.name.length > MAX_LENGTHS.name) {
      return t("nameLong");
    }

    if (!data.email) {
      return t("emailRequired");
    }

    if (
      data.email.length > MAX_LENGTHS.email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
    ) {
      return t("emailInvalid");
    }

    if (!data.phone) return t("phoneRequired");

    const normalizedPhone = data.phone
      .replace(/[٠-٩۰-۹]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹".indexOf(digit) % 10))
      .replace(/[\s().-]/g, "");

    if (normalizedPhone.length > MAX_LENGTHS.phone ||
        !(/^\+?[1-9]\d{7,14}$/.test(normalizedPhone) || /^01[0125]\d{8}$/.test(normalizedPhone))) {
      return t("phoneInvalid");
    }

    if (data.subject.length > MAX_LENGTHS.subject) {
      return t("subjectLong");
    }

    if (data.message.length < 10) {
      return t("messageShort");
    }

    if (data.message.length > MAX_LENGTHS.message) {
      return t("messageLong");
    }

    return null;
  }

  function setSubmitting(value) {
    isSubmitting = value;

    submitButton.disabled = value;
    submitButton.setAttribute("aria-busy", String(value));

    if (value) {
      submitButton.textContent = t("sending");
    } else {
      submitButton.textContent = originalButtonText || t("submit");
    }
  }

  async function sendMessage(data) {
    const controller = new AbortController();

    const timeoutId = setTimeout(function () {
      controller.abort();
    }, REQUEST_TIMEOUT);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(data),
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal
      });

      let result = {};

      try {
        result = await response.json();
      } catch (_) {
        result = {};
      }

      if (response.status === 429) {
        throw new Error("RATE_LIMIT");
      }

      if (response.status === 503) {
        throw new Error("SERVICE_UNAVAILABLE");
      }

      if (!response.ok) {
  throw new Error("REQUEST_FAILED");
}

if (!result || result.success !== true) {
  throw new Error("REQUEST_FAILED");
}

return result;
      
    } finally {
      clearTimeout(timeoutId);
    }
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (isSubmitting) return;

    const data = {
      name: getField("name"),
      email: getField("email"),
      phone: getField("phone"),
      subject: getField("subject"),
      message: getField("message"),
      website: getField("website")
    };

    const validationError = validateForm(data);

    if (validationError) {
      showStatus(validationError, "error");
      return;
    }

    setSubmitting(true);
    showStatus(t("loading"), "loading");

    try {
      await sendMessage(data);

      showStatus(t("success"), "success");
      form.reset();

    } catch (error) {
      let message = t("failed");

      if (error.name === "AbortError") {
        message = t("timeout");
      } else if (error.message === "RATE_LIMIT") {
        message = t("tooMany");
      } else if (error.message === "SERVICE_UNAVAILABLE") {
        message = t("unavailable");
      } else if (error instanceof TypeError) {
        message = t("connection");
      }

      showStatus(message, "error");

    } finally {
      setSubmitting(false);
    }
  });

  const observer = new MutationObserver(function () {
    if (!isSubmitting) {
      originalButtonText = t("submit");
      submitButton.textContent = originalButtonText;
    }
  });

  observer.observe(html, {
    attributes: true,
    attributeFilter: ["lang"]
  });

  originalButtonText = t("submit");
  submitButton.textContent = originalButtonText;

})();
