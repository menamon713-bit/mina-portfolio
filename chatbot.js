/* CYVEX PORTFOLIO ASSISTANT — predefined local answers, no external API */
(() => {
  "use strict";
  const init = () => {
    if (document.getElementById("cyvexChatPanel")) return;
    const en = () => (document.documentElement.lang || "ar").toLowerCase().startsWith("en");
    const data = {
      ar: {
        open:"افتح مساعد CYVEX", close:"إغلاق المحادثة", title:"مساعد M.A.S.H CYVEX",
        status:"معلومات البورتفوليو فقط",
        notice:"إجابات محددة مسبقًا عن الموقع. لا ترسل كلمات مرور أو بيانات حساسة.",
        welcome:"أهلًا بك. أقدر أساعدك في معرفة صاحب الموقع والمشاريع والخدمات والمهارات والتواصل وشروط الاستخدام والخصوصية.",
        placeholder:"اكتب سؤالك هنا...", send:"إرسال",
        topics:["الخدمات","المشاريع","التواصل","شروط الاستخدام","الخصوصية","الإبلاغ عن ثغرة"],
        fallback:"أقدر أجاوب فقط عن المعلومات المحددة مسبقًا الخاصة بهذا البورتفوليو. جرّب أحد الموضوعات الظاهرة أو اسأل عن المشاريع أو الخدمات أو التواصل.",
        profile:"M.A.S.H CYVEX هو صاحب هذا البورتفوليو، ويهتم بتطوير الويب والأمن السيبراني. يمكنك معرفة المزيد من قسم «من أنا؟».",
        services:"المجالات المعروضة تشمل تطوير واجهات الويب وتجربة المستخدم والاهتمام بأمن تطبيقات الويب والشبكات.",
        projects:"تقدر تشوف المشاريع المنشورة من قسم «المشاريع» في الموقع. تفاصيل كل مشروع وروابطه تظهر حسب المعلومات المنشورة له.",
        skills:"المهارات المعروضة تشمل HTML وCSS وJavaScript وReact وNode.js وPython وموضوعات في أمن الويب والشبكات. مستويات التقدم تقديرية وليست شهادات رسمية.",
        contact:"للتواصل، استخدم نموذج «تواصل معي» أو روابط التواصل المنشورة في الموقع. لا تكتب بيانات حساسة داخل المحادثة.",
        terms:"قواعد الاستخدام: استخدم الموقع بشكل قانوني فقط. يُمنع محاولة اختراق الموقع أو لوحة الإدارة أو قواعد البيانات، أو الوصول غير المصرح به، أو تعطيل الخدمة، أو سرقة البيانات، أو انتحال الهوية، أو نسخ المحتوى لانتحال صاحبه. يُمنع رفع محتوى ضار أو إساءة استخدام النماذج والروابط. قد تُقيّد محاولات الإساءة وفقًا للقانون المعمول به.",
        privacy:"خصوصية المساعد: هذه الدردشة تعمل محليًا داخل صفحة الموقع؛ لا ترسل نص سؤالك إلى نموذج ذكاء اصطناعي أو خدمة دردشة خارجية، ولا تحفظ سجل المحادثة. نموذج التواصل وظيفة منفصلة وقد يرسل البيانات التي تدخلها لمعالجة رسالتك؛ لا ترسل كلمات مرور أو بيانات مالية أو معلومات شديدة الحساسية.",
        security:"لا يوجد ضمان بأن أي موقع آمن بنسبة 100%. لا تختبر الموقع أو أي نظام آخر إلا بتصريح واضح. لا تحاول الوصول إلى بيانات الغير أو تعديلها أو تعطيل الخدمة. التحذيرات النصية لا تغني عن الحماية التقنية والمراقبة.",
        report:"إذا لاحظت مشكلة أمنية، أبلغ صاحب الموقع عبر وسيلة التواصل المنشورة. اذكر وصفًا مختصرًا وتأثيرًا محتملًا دون استغلال المشكلة أو الوصول إلى بيانات الآخرين أو تعطيل الخدمة. لا ترفق كلمات مرور أو بيانات شخصية.",
        copyright:"محتوى وتصميم وأعمال البورتفوليو محمية بحقوق أصحابها. لا تنسخ الموقع أو تنتحل هويته أو تعيد نشر محتواه باعتباره عملك. اطلب إذنًا قبل إعادة استخدام أي مادة غير مرخصة.",
        harmful:"لا أساعد في سرقة الموقع أو اختراقه أو تجاوز الحماية أو الوصول غير المصرح به. أستطيع توضيح قواعد الاستخدام الآمن وطريقة الإبلاغ المسؤول عن الثغرات.",
        bot:"أنا مساعد معلومات بسيط بإجابات كتبها صاحب الموقع مسبقًا. لا أستخدم نموذج ذكاء اصطناعي، ولا أجيب عن الأسئلة العامة خارج نطاق البورتفوليو."
      },
      en: {
        open:"Open CYVEX assistant", close:"Close chat", title:"M.A.S.H CYVEX Assistant",
        status:"Portfolio information only",
        notice:"Predefined answers about this website. Do not submit passwords or sensitive data.",
        welcome:"Welcome. I can answer predefined questions about this portfolio, projects, services, skills, contact, acceptable use and privacy.",
        placeholder:"Type your question...", send:"Send",
        topics:["Services","Projects","Contact","Terms of use","Privacy","Report a vulnerability"],
        fallback:"I can only answer predefined questions about this portfolio. Try a topic or ask about projects, services or contact details.",
        profile:"M.A.S.H CYVEX owns this portfolio and focuses on web development and cybersecurity. See the About section.",
        services:"The portfolio highlights web interface development, user experience, and an interest in web application and network security.",
        projects:"Browse published work in the Projects section. Details and links depend on the information published for each project.",
        skills:"Displayed skills include HTML, CSS, JavaScript, React, Node.js, Python, and web/network security topics. Progress levels are self-assessments, not official certifications.",
        contact:"Use the Contact form or contact links published on this website. Do not enter sensitive information in this chat.",
        terms:"Acceptable use: use this website only for lawful purposes. Attempts to break into the website, admin area or database; unauthorized access; service disruption; data theft; impersonation; copying content to misrepresent ownership; malicious uploads; and abuse of forms or links are prohibited. Abuse may result in access restrictions and may be handled under applicable law.",
        privacy:"Assistant privacy: this chat runs locally in the page. Your message is not sent to an external AI model or chat service, and the conversation history is not saved. The website contact form is separate and may send submitted details to process your message. Do not submit passwords, financial details or highly sensitive information.",
        security:"No website can be guaranteed 100% secure. Do not test this or any other system without explicit authorization. Do not access, change or disrupt other people's data or services. Textual rules do not replace technical security controls and monitoring.",
        report:"If you notice a security issue, contact the site owner through the published contact method. Provide a brief description and potential impact without exploiting it, accessing other people's data or disrupting service. Do not include passwords or personal data.",
        copyright:"Portfolio content, design and work remain the property of their respective owners. Do not copy the website, impersonate it, or republish its content as your own. Obtain permission before reusing material that is not licensed for reuse.",
        harmful:"I can't help steal, break into, bypass protections on, or gain unauthorized access to a website. I can explain safe-use rules and responsible vulnerability reporting.",
        bot:"I am a simple information assistant with answers written in advance by the site owner. I do not use an AI model and cannot answer general questions outside this portfolio."
      }
    };
    const normalize = s => String(s).toLowerCase().normalize("NFKC")
      .replace(/[\u064B-\u065F\u0670\u0640]/g,"")
      .replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim();
    const rules = [
      ["harmful",["ازاي اهكر","اهكر الموقع","اختراق الموقع","اسرق الموقع","سرقة الموقع","تجاوز الحماية","اكسر الحماية","hack the site","steal the website","bypass security","break into"]],
      ["privacy",["خصوصية","الخصوصيه","بياناتي","بيانات الزوار","privacy","personal data","chat data"]],
      ["terms",["شروط الاستخدام","شروط الموقع","قواعد الاستخدام","المسموح والممنوع","ممنوع","terms of use","acceptable use","website rules"]],
      ["report",["ابلغ عن ثغرة","الابلاغ عن ثغرة","اكتشفت ثغرة","ثغرة امنية","responsible disclosure","report a vulnerability","security issue"]],
      ["copyright",["حقوق الملكية","حقوق النشر","سرقة المحتوى","نسخ الموقع","copyright","copy the website","intellectual property"]],
      ["security",["امان الموقع","امن الموقع","حماية الموقع","اختبار الموقع","security","website safety"]],
      ["services",["الخدمات","بتقدم ايه","بتعمل ايه","مجالات العمل","services","what do you do"]],
      ["projects",["المشاريع","مشاريعك","اعمالك","portfolio projects","projects","your work"]],
      ["skills",["المهارات","التقنيات","لغات البرمجة","skills","technologies"]],
      ["contact",["التواصل","اتواصل","رقم التواصل","contact","email","contact details"]],
      ["profile",["مين انت","مين صاحب الموقع","من صاحب الموقع","من انا","who are you","site owner"]],
      ["bot",["انت ذكاء اصطناعي","هل انت ai","الشات بوت","المساعد","chatbot","are you ai"]]
    ];
    const answerKey = question => {
      const q = normalize(question);
      for (const [key, terms] of rules) if (terms.some(term => q.includes(normalize(term)))) return key;
      return "fallback";
    };
    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text !== undefined) n.textContent = text;
      return n;
    };
    const launcher = el("button","cyvex-chat-launcher");
    const speechBubble = el("span","cyvex-chat-bubble");
    speechBubble.setAttribute("aria-hidden","true");
    const robotImage = el("img","cyvex-chat-robot");
    robotImage.src = "/assets/cyvex-mascot.svg?v=1";
    robotImage.alt = "";
    robotImage.setAttribute("aria-hidden","true");
    robotImage.decoding = "async";
    launcher.append(speechBubble,robotImage);
    launcher.type = "button"; launcher.id = "cyvexChatLauncher";
    launcher.setAttribute("aria-controls","cyvexChatPanel");
    launcher.setAttribute("aria-expanded","false");
    const panel = el("section","cyvex-chat-panel");
    panel.id = "cyvexChatPanel"; panel.hidden = true;
    panel.setAttribute("role","dialog"); panel.setAttribute("aria-modal","false");
    panel.setAttribute("aria-labelledby","cyvexChatTitle");
    const head = el("header","cyvex-chat-head");
    const brand = el("div","cyvex-chat-brand");
    const avatar = el("span","cyvex-chat-avatar","🤖");
    avatar.setAttribute("aria-hidden","true");
    const brandText = el("div");
    const title = el("strong"); title.id = "cyvexChatTitle";
    const status = el("small"); brandText.append(title,status);
    brand.append(avatar,brandText);
    const close = el("button","cyvex-chat-close","×"); close.type = "button";
    head.append(brand,close);
    const notice = el("div","cyvex-chat-notice");
    const messages = el("div","cyvex-chat-messages");
    messages.setAttribute("aria-live","polite"); messages.setAttribute("aria-relevant","additions");
    const chips = el("div","cyvex-chat-chips");
    const form = el("form","cyvex-chat-form");
    const input = el("input"); input.type = "text"; input.name = "question";
    input.maxLength = 240; input.autocomplete = "off"; input.spellcheck = false;
    const send = el("button"); send.type = "submit";
    form.append(input,send); panel.append(head,notice,messages,chips,form);
    document.body.append(launcher,panel);
    let recent = [];
    let speechHideTimer = 0;
    const t = () => en() ? data.en : data.ar;
    let voiceEnabled = true;
    const speakAudio = message => {
      if (!voiceEnabled || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(String(message).slice(0, 420));
        utterance.lang = en() ? "en-US" : "ar-EG";
        utterance.rate = 0.96;
        utterance.pitch = 1.04;
        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find(voice => en()
          ? /^en(-|_)/i.test(voice.lang)
          : /^ar(-|_)/i.test(voice.lang) && /EG/i.test(voice.lang))
          || voices.find(voice => en()
            ? /^en(-|_)/i.test(voice.lang)
            : /^ar(-|_)/i.test(voice.lang));
        if (preferred) utterance.voice = preferred;
        window.speechSynthesis.speak(utterance);
      } catch (error) {
        console.warn("[CYVEX] Voice playback unavailable.", error);
      }
    };
    const speak = message => {
      if (!panel.hidden || document.visibilityState !== "visible") return;
      speechBubble.textContent = message;
      launcher.classList.add("is-speaking");
      window.clearTimeout(speechHideTimer);
      speechHideTimer = window.setTimeout(() => launcher.classList.remove("is-speaking"), 5200);
    };
    const hideSpeech = () => {
      window.clearTimeout(speechHideTimer);
      launcher.classList.remove("is-speaking");
    };
    const addMessage = (text,kind) => {
      messages.appendChild(el("div","cyvex-chat-message "+kind,text));
      while (messages.children.length > 30) messages.removeChild(messages.firstElementChild);
      messages.scrollTop = messages.scrollHeight;
    };
    const refresh = () => {
      const c=t();
      launcher.setAttribute("aria-label",c.open); close.setAttribute("aria-label",c.close);
      title.textContent=c.title; status.textContent=c.status; notice.textContent=c.notice;
      input.placeholder=c.placeholder; input.setAttribute("aria-label",c.placeholder);
      send.textContent=c.send; panel.dir=en()?"ltr":"rtl"; form.dir=panel.dir;
      chips.replaceChildren();
      c.topics.forEach((label,i) => {
        const b=el("button","cyvex-chat-chip",label); b.type="button";
        b.dataset.topic=["services","projects","contact","terms","privacy","report"][i];
        chips.appendChild(b);
      });
    };
    const open = () => { hideSpeech(); panel.hidden=false; launcher.setAttribute("aria-expanded","true"); speakAudio(en()?"Hello! I am CYVEX. How can I help you?":"أهلًا، أنا سايفكس. أقدر أساعدك إزاي؟"); input.focus(); };
    const shut = () => { panel.hidden=true; launcher.setAttribute("aria-expanded","false"); launcher.focus(); };
    const submit = value => {
      const now=Date.now(); recent=recent.filter(ts=>now-ts<60000);
      if (recent.length>=8) {
        addMessage(en()?"Please wait before asking again.":"انتظر قليلًا قبل إرسال سؤال آخر.","bot"); return;
      }
      recent.push(now); addMessage(value,"user");
      const answer = t()[answerKey(value)]||t().fallback;
      addMessage(answer,"bot");
      speak(en()?"I have an answer for you.":"عندي إجابة لسؤالك.");
      speakAudio(answer);
    };
    refresh(); addMessage(t().welcome,"bot");
    const welcomeLines = () => en()
      ? [
          "Welcome! I'm CYVEX, your virtual assistant.",
          "Glad you're here. Ask me about services and projects.",
          "Looking for something specific? I can guide you.",
          "Need help or have a question? I'm here to help."
        ]
      : [
          "أهلًا بيك في M.A.S.H CYVEX! أنا المساعد الافتراضي، وتقدر تسألني عن أي خدمة.",
          "نورت الموقع! حابب تتعرف على المشاريع والخدمات؟ أنا أساعدك.",
          "بتدور على خدمة معينة؟ اسألني وأنا أوضح لك التفاصيل.",
          "لو عندك أي استفسار، أنا موجود لمساعدتك."
        ];
    let welcomeIndex = 0;
    let welcomeTimer = 0;
    const showWelcome = () => {
      if (!panel.hidden || document.visibilityState !== "visible") return;
      const lines = welcomeLines();
      speak(lines[welcomeIndex % lines.length]);
      welcomeIndex += 1;
    };
    // Greet visitors shortly after the page loads, then rotate friendly prompts.
    window.setTimeout(showWelcome, 650);
    welcomeTimer = window.setInterval(showWelcome, 10500);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && panel.hidden) {
        window.setTimeout(showWelcome, 500);
      }
    });
    launcher.addEventListener("pointerenter", () => {
      if (panel.hidden) speak(en()?"Tap me to chat.":"اضغط عليّ عشان نتكلم.");
    });
    launcher.addEventListener("click",()=>panel.hidden?open():shut());
    close.addEventListener("click",shut);
    form.addEventListener("submit",event=>{
      event.preventDefault(); const value=input.value.trim();
      if(!value) return;
      if(value.length>240){addMessage(en()?"Keep your question under 240 characters.":"خلّي السؤال أقل من 240 حرفًا.","bot");return;}
      input.value=""; submit(value);
    });
    chips.addEventListener("click",event=>{
      const b=event.target.closest("button[data-topic]"); if(!b)return;
      addMessage(b.textContent,"user"); const answer=t()[b.dataset.topic]||t().fallback; addMessage(answer,"bot"); speakAudio(answer);
    });
    document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!panel.hidden)shut();});
    new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  };
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
