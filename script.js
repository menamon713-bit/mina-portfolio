/* =====================================================
   M.A.S.H CYVEX — Main JavaScript
   Navigation / Sidebar / Modals
   Language / Theme / Projects API / WhatsApp
===================================================== */

(() => {
  "use strict";

  /* HELPERS */

  const $ = (selector, root = document) =>
    root.querySelector(selector);

  const $$ = (selector, root = document) =>
    Array.from(root.querySelectorAll(selector));

  const html = document.documentElement;
  const body = document.body;

  const safeStorage = {
    get(key, fallback = null) {
      try {
        return localStorage.getItem(key) ?? fallback;
      } catch {
        return fallback;
      }
    },

    set(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        // Storage may be unavailable.
      }
    }
  };

  /* TRANSLATIONS */

  const translations = {
    ar: {
      brandCaption: "DEVELOPER PORTFOLIO",
      profileRole: "💻 Freelance Frontend Developer · 🔐 Cybersecurity Enthusiast · 🌐 Network Security · 🔎 Vulnerability Research",
      available: "متاح للمشاريع",

      navHome: "الرئيسية",
      navAbout: "من أنا",
      navSkills: "المهارات",
      navProjects: "المشاريع",
      navContact: "تواصل معي",

      heroLabel: "مرحباً بك في مساحتي التقنية",
      heroGreeting: "أهلاً، أنا",
      heroSubtitle: "💻 Freelance Frontend Developer · 🔐 Cybersecurity Enthusiast · 🌐 Network Security · 🔎 Vulnerability Research",
      heroDescription:
        "أعمل على بناء تجارب ويب حديثة، وأهتم بأمن التطبيقات والشبكات واكتشاف الثغرات ومعالجتها.",
      viewProjects: "استكشف مشاريعي",
      contactMe: "تواصل معي",
      location: "سوهاج، مصر",
      englishLevel: "الإنجليزية: متوسط",

      statOne: "ثغرات تم اكتشافها",
      statTwo: "مشاركة في Bug Bounty",
      statThree: "مشاريع تقنية",

      focusKicker: "مجالات العمل",
      focusTitle: "ما الذي أركز عليه؟",
      focusWebTitle: "تطوير الويب",
      focusWebText: "تصميم وتطوير واجهات ويب حديثة ومتجاوبة.",
      focusSecurityTitle: "الأمن السيبراني",
      focusSecurityText:
        "فهم المخاطر الأمنية واكتشاف نقاط الضعف ومعالجتها.",
      focusNetworkTitle: "أمن الشبكات",
      focusNetworkText: "تحليل الشبكات وتحسين إعدادات الحماية.",

      aboutKicker: "تعرف عليّ",
      aboutTitle: "من أنا؟",
      aboutSubtitle: "نبذة عن اهتماماتي ومجالات عملي التقنية.",
      aboutHello: "مرحباً، أنا M.A.S.H CYVEX",
      aboutTextOne:
        "مطور ويب مهتم ببناء واجهات مستخدم عملية وحديثة، مع اهتمام بالأداء وتجربة المستخدم والتوافق مع مختلف الأجهزة.",
      aboutTextTwo:
        "أهتم أيضاً بالأمن السيبراني، وأعمل على تعلم وتحليل أمن التطبيقات والشبكات واكتشاف الثغرات الأمنية والتعامل معها بطريقة مسؤولة.",
      aboutTextThree:
        "أطور مهاراتي باستمرار من خلال التعلم والتطبيق العملي وبناء المشاريع التقنية.",

      detailName: "الاسم",
      detailRole: "المجال",
      detailRoleValue: "Frontend Development · Cybersecurity · Network Security · Vulnerability Research",
      detailLocation: "الموقع",
      detailLanguage: "اللغة الإنجليزية",
      detailAvailability: "الحالة",

      valueOneTitle: "التعلم المستمر",
      valueOneText: "تطوير المعرفة والمهارات التقنية باستمرار.",
      valueTwoTitle: "التطبيق العملي",
      valueTwoText: "تحويل الأفكار إلى مشاريع وتجارب عملية.",
      valueThreeTitle: "الأمان والمسؤولية",
      valueThreeText: "الاهتمام ببناء حلول أكثر أماناً وموثوقية.",

      skillsKicker: "قدراتي التقنية",
      skillsTitle: "المهارات",
      skillsSubtitle:
        "التقنيات والأدوات التي أتعلمها وأستخدمها في مشاريعي.",
      skillNetwork: "أمن الشبكات",
      skillWebSecurity: "أمن تطبيقات الويب",
      skillVulnerability: "اكتشاف ومعالجة الثغرات",
      skillsNote:
        "مستويات التقدم المعروضة تقديرية وتعبر عن تقييم ذاتي للمهارات، وليست شهادات أو اختبارات رسمية.",

      projectsKicker: "أعمالي التقنية",
      projectsTitle: "المشاريع",
      projectsSubtitle:
        "مجموعة من المشاريع والتجارب التي عملت عليها.",
      viewDetails: "عرض التفاصيل",
      liveDemo: "الموقع المباشر",
      github: "مستودع GitHub",
      noProjects: "لا توجد مشاريع منشورة حالياً.",
      projectsError: "تعذر تحميل المشاريع حالياً.",
      retry: "إعادة المحاولة",
      securityCaseStatus: "اجتاز إعادة الاختبار",
      securityCaseKicker: "دراسة حالة أمنية خاصة",
      securityCaseTitle: "تقييم أمني ومعالجة نقاط الضعف",
      securityCaseSummary: "مشاركة أمنية خاصة تضمنت تقييمًا أمنيًا، وتوثيق النتائج، ثم التحقق من الإصلاحات عبر إعادة الاختبار.",
      securityCaseFindings: "نتائج أمنية موثقة",
      securityCaseRetest: "لم تعد قابلة لإعادة الإنتاج",
      securityCaseStepOne: "إجراء التقييم الأمني وتوثيق النتائج.",
      securityCaseStepTwo: "تسليم تقرير فني للجهة المالكة.",
      securityCaseStepThree: "تنفيذ الإصلاحات بواسطة الجهة المالكة.",
      securityCaseStepFour: "إعادة اختبار النتائج والتحقق من عدم ظهورها مجددًا.",
      securityCaseConfidential: "تم حذف جميع تفاصيل العميل والهدف والبنية التحتية والأدلة الفنية حفاظًا على السرية.",

      contactKicker: "لنتواصل",
      contactTitle: "تواصل معي",
      contactSubtitle:
        "للاستفسارات أو مناقشة مشروع أو تعاون تقني.",
      contactHeadline: "هل لديك فكرة أو مشروع؟",
      contactText:
        "يمكنك إرسال رسالة مباشرة من خلال النموذج.",
      contactSocialTitle: "تواصل عبر المنصات",

      formSubmit: "إرسال الرسالة",
      formSending: "جارٍ إرسال الرسالة...",
      formSuccess: "تم إرسال رسالتك بنجاح.",
      formError:
        "تعذر إرسال الرسالة. حاول مرة أخرى لاحقاً.",
      formInvalid:
        "تأكد من إدخال البيانات بشكل صحيح.",
      formRateLimit:
        "تم الوصول إلى حد الإرسال. حاول مرة أخرى لاحقاً.",
      nameLabel: "الاسم",
      emailLabel: "البريد الإلكتروني",
      subjectLabel: "الموضوع",
      messageLabel: "الرسالة",

      contactFooterTitle: "شكراً لزيارتك",
      contactFooterText:
        "أقدّر وقتك واهتمامك باستكشاف أعمالي.",
      rights: "جميع الحقوق محفوظة.",
      footerMade: "صُنع باهتمام بالتفاصيل.",

      closeMenu: "إغلاق القائمة",
      openMenu: "فتح القائمة",
      changeTheme: "تغيير المظهر",
      switchLanguage: "تغيير اللغة",
      close: "إغلاق"
    },

    en: {
      brandCaption: "DEVELOPER PORTFOLIO",
      profileRole: "💻 Freelance Frontend Developer · 🔐 Cybersecurity Enthusiast · 🌐 Network Security · 🔎 Vulnerability Research",
      available: "Available for projects",

      navHome: "Home",
      navAbout: "About",
      navSkills: "Skills",
      navProjects: "Projects",
      navContact: "Contact",

      heroLabel: "Welcome to my tech space",
      heroGreeting: "Hello, I'm",
      heroSubtitle: "💻 Freelance Frontend Developer · 🔐 Cybersecurity Enthusiast · 🌐 Network Security · 🔎 Vulnerability Research",
      heroDescription:
        "I build modern web experiences and focus on application security, network security, vulnerability discovery, and remediation.",
      viewProjects: "Explore My Projects",
      contactMe: "Contact Me",
      location: "Sohag, Egypt",
      englishLevel: "English: Intermediate",

      statOne: "Vulnerabilities Discovered",
      statTwo: "Bug Bounty Participation",
      statThree: "Technical Projects",

      focusKicker: "What I Do",
      focusTitle: "What Do I Focus On?",
      focusWebTitle: "Web Development",
      focusWebText:
        "Building modern and responsive web interfaces.",
      focusSecurityTitle: "Cybersecurity",
      focusSecurityText:
        "Understanding security risks, identifying weaknesses, and addressing them.",
      focusNetworkTitle: "Network Security",
      focusNetworkText:
        "Analyzing networks and improving security configurations.",

      aboutKicker: "Get to Know Me",
      aboutTitle: "About Me",
      aboutSubtitle:
        "An overview of my interests and technical work.",
      aboutHello: "Hello, I'm M.A.S.H CYVEX",
      aboutTextOne:
        "A web developer interested in building practical and modern user interfaces, with a focus on performance, user experience, and cross-device compatibility.",
      aboutTextTwo:
        "I'm also interested in cybersecurity, learning and analyzing application and network security, discovering vulnerabilities, and handling them responsibly.",
      aboutTextThree:
        "I continuously develop my skills through learning, hands-on practice, and building technical projects.",

      detailName: "Name",
      detailRole: "Field",
      detailRoleValue: "Frontend Development · Cybersecurity · Network Security · Vulnerability Research",
      detailLocation: "Location",
      detailLanguage: "English",
      detailAvailability: "Status",

      valueOneTitle: "Continuous Learning",
      valueOneText:
        "Continuously improving technical knowledge and skills.",
      valueTwoTitle: "Practical Experience",
      valueTwoText:
        "Turning ideas into practical projects and experiences.",
      valueThreeTitle: "Security & Responsibility",
      valueThreeText:
        "Building safer and more reliable solutions.",

      skillsKicker: "Technical Abilities",
      skillsTitle: "Skills",
      skillsSubtitle:
        "Technologies and tools I learn and use in my projects.",
      skillNetwork: "Network Security",
      skillWebSecurity: "Web Application Security",
      skillVulnerability:
        "Vulnerability Discovery & Remediation",
      skillsNote:
        "The displayed progress levels are estimates based on self-assessment, not official certificates or test results.",

      projectsKicker: "My Work",
      projectsTitle: "Projects",
      projectsSubtitle:
        "A collection of projects and experiments I have worked on.",
      viewDetails: "View Details",
      liveDemo: "Live Demo",
      github: "GitHub Repository",
      noProjects: "There are no published projects yet.",
      projectsError:
        "Unable to load projects. Please try again.",
      retry: "Retry",
      securityCaseStatus: "Retest Passed",
      securityCaseKicker: "Confidential Security Case Study",
      securityCaseTitle: "Security Assessment & Remediation",
      securityCaseSummary: "A private security engagement covering an assessment, documented findings, and follow-up verification through retesting.",
      securityCaseFindings: "Documented security findings",
      securityCaseRetest: "No longer reproducible",
      securityCaseStepOne: "Conducted the security assessment and documented the findings.",
      securityCaseStepTwo: "Delivered a technical report to the system owner.",
      securityCaseStepThree: "Remediation was performed by the system owner.",
      securityCaseStepFour: "Retested the findings and verified they no longer appeared.",
      securityCaseConfidential: "All client, target, infrastructure, and technical evidence details have been omitted to preserve confidentiality.",

      contactKicker: "Get in Touch",
      contactTitle: "Contact Me",
      contactSubtitle:
        "For inquiries, project discussions, or technical collaboration.",
      contactHeadline: "Have an Idea or a Project?",
      contactText:
        "You can send a message directly through the form.",
      contactSocialTitle: "Connect on Social Media",

      formSubmit: "Send Message",
      formSending: "Sending message...",
      formSuccess: "Your message was sent successfully.",
      formError:
        "Unable to send your message. Please try again later.",
      formInvalid:
        "Please check your information and try again.",
      formRateLimit:
        "The sending limit has been reached. Try again later.",
      nameLabel: "Name",
      emailLabel: "Email",
      subjectLabel: "Subject",
      messageLabel: "Message",

      contactFooterTitle: "Thanks for Visiting",
      contactFooterText:
        "I appreciate your time and interest in exploring my work.",
      rights: "All rights reserved.",
      footerMade: "Made with attention to detail.",

      closeMenu: "Close menu",
      openMenu: "Open menu",
      changeTheme: "Change appearance",
      switchLanguage: "Switch language",
      close: "Close"
    }
  };

  /* PROJECTS STATE */

  const projectsGrid = $("#projectsGrid");
  const projectsStatus = $("#projectsStatus");

  let projectsData = [];
  let projectsLoaded = false;
  let projectsLoading = false;

  const PROJECTS_CACHE_KEY = "mash-public-projects-v1";

  function readCachedProjects() {
    const raw = safeStorage.get(PROJECTS_CACHE_KEY);

    if (!raw) return null;

    try {
      const cached = JSON.parse(raw);

      if (
        !cached ||
        !Array.isArray(cached.projects) ||
        !Number.isFinite(cached.savedAt)
      ) {
        return null;
      }

      return cached.projects.filter(project =>
        project &&
        typeof project === "object" &&
        !Array.isArray(project) &&
        project.is_visible !== false
      );
    } catch {
      return null;
    }
  }

  function saveCachedProjects(projects) {
    safeStorage.set(
      PROJECTS_CACHE_KEY,
      JSON.stringify({
        savedAt: Date.now(),
        projects
      })
    );
  }

  function currentDictionary() {
    return translations[html.lang] || translations.ar;
  }

  function currentProjectText(project, arValue, enValue) {
    return html.lang === "ar"
      ? (project[arValue] || project[enValue] || "")
      : (project[enValue] || project[arValue] || "");
  }

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined && text !== null) {
      element.textContent = String(text);
    }

    return element;
  }

  function safeHttpUrl(value) {
    if (typeof value !== "string" || !value.trim()) {
      return "";
    }

    try {
      const url = new URL(value, window.location.origin);

      if (
        url.protocol !== "https:" &&
        url.protocol !== "http:"
      ) {
        return "";
      }

      if (url.username || url.password) {
        return "";
      }

      if (
        url.origin !== window.location.origin &&
        url.protocol !== "https:"
      ) {
        return "";
      }

      return url.href;
    } catch {
      return "";
    }
  }

  function safeImageUrl(value) {
    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.length > 2000
    ) {
      return "";
    }

    try {
      const url = new URL(value.trim(), window.location.origin);

      if (
        url.protocol !== "https:" &&
        url.protocol !== "http:"
      ) {
        return "";
      }

      if (
        url.protocol === "http:" &&
        url.origin !== window.location.origin
      ) {
        return "";
      }

      if (url.username || url.password) {
        return "";
      }

      return url.href;
    } catch {
      return "";
    }
  }

  function getProjectFallbackImage(project) {
    const liveUrl = safeHttpUrl(project.live_url);

    if (!liveUrl) return "";

    try {
      const hostname = new URL(liveUrl).hostname.toLowerCase();

      if (hostname === "velora-estates-blush.vercel.app") {
        return "/velora-estates-preview.png";
      }
    } catch {
      return "";
    }

    return "";
  }

  function makeProjectVisual(project) {
    const imageUrl = safeImageUrl(project.image_url);
    const fallbackImageUrl = getProjectFallbackImage(project);
    const displayImageUrl = imageUrl || fallbackImageUrl;

    if (displayImageUrl) {
      const wrapper = makeElement("div", "project-image");
      const image = document.createElement("img");

      image.src = displayImageUrl;
      image.alt = currentProjectText(
        project,
        "title_ar",
        "title_en"
      );
      image.loading = "lazy";
      image.decoding = "async";

      image.onerror = () => {
        if (
          fallbackImageUrl &&
          image.src !== new URL(fallbackImageUrl, window.location.origin).href
        ) {
          image.src = fallbackImageUrl;
          return;
        }

        wrapper.remove();
      };

      wrapper.appendChild(image);

      return wrapper;
    }

    const visualClass =
      typeof project.visual_style === "string" &&
      /^[a-z0-9_-]{1,60}$/i.test(project.visual_style)
        ? project.visual_style
        : "project-visual-default";

    const visual = makeElement(
      "div",
      `project-visual ${visualClass}`
    );

    const icon = makeElement(
      "span",
      "project-visual-icon",
      "⌘"
    );

    icon.setAttribute("aria-hidden", "true");

    const category = makeElement(
      "span",
      "project-category",
      currentProjectText(
        project,
        "category_ar",
        "category_en"
      )
    );

    visual.append(icon, category);

    return visual;
  }

     function makeProjectActions(project) {
    const actions = makeElement("div", "project-actions");

    const liveUrl = safeHttpUrl(project.live_url);
    const githubUrl = safeHttpUrl(project.github_url);
    const dictionary = currentDictionary();

    if (liveUrl) {
      const link = makeElement("a", "project-link");

      link.href = liveUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const label = makeElement(
        "span",
        "",
        dictionary.liveDemo
      );

      const arrow = makeElement("span", "", "↗");
      arrow.setAttribute("aria-hidden", "true");

      link.append(label, arrow);
      actions.appendChild(link);
    }

    if (githubUrl) {
      const link = makeElement("a", "project-link");

      link.href = githubUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const label = makeElement(
        "span",
        "",
        dictionary.github
      );

      const arrow = makeElement("span", "", "↗");
      arrow.setAttribute("aria-hidden", "true");

      link.append(label, arrow);
      actions.appendChild(link);
    }

    return actions;
  }

  function openProjectDetails(project) {
    const modal = $("#projectModal");
    const title = $("#projectModalTitle");
    const category = $("#projectModalCategory");
    const intro = $("#projectModalIntro");
    const details = $("#projectModalDetails");
    const actions = $("#projectModalActions");

    if (
      !modal ||
      !title ||
      !category ||
      !intro ||
      !details ||
      !actions
    ) {
      return;
    }

    const ar = html.lang === "ar";

    title.textContent = currentProjectText(
      project,
      "title_ar",
      "title_en"
    );

    category.textContent = currentProjectText(
      project,
      "category_ar",
      "category_en"
    );

    intro.textContent = currentProjectText(
      project,
      "description_ar",
      "description_en"
    );

    details.replaceChildren();
    actions.replaceChildren();

    const rawDetails = ar
      ? project.details_ar
      : project.details_en;

    const detailObject =
      rawDetails &&
      typeof rawDetails === "object" &&
      !Array.isArray(rawDetails)
        ? rawDetails
        : {};

    Object.entries(detailObject).forEach(([key, value]) => {
      if (key === "intro") return;

      let heading = "";
      let description = "";

      if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value)
      ) {
        heading =
          typeof value.title === "string"
            ? value.title
            : "";

        description =
          typeof value.text === "string"
            ? value.text
            : "";
      } else if (typeof value === "string") {
        description = value;
      }

      if (!heading && !description) return;

      const item = makeElement("div", "modal-detail");

      if (heading) {
        item.appendChild(
          makeElement("strong", "", heading)
        );
      }

      if (description) {
        item.appendChild(
          makeElement("p", "", description)
        );
      }

      details.appendChild(item);
    });

    const projectActions = makeProjectActions(project);

    actions.replaceChildren(
      ...projectActions.childNodes
    );

    openModal("projectModal");
  }

  function showProjectsStatus(message, allowRetry = false) {
    if (!projectsGrid) return;

    const status = makeElement(
      "p",
      "projects-status",
      message
    );

    if (allowRetry) {
      const button = makeElement(
        "button",
        "project-link projects-retry",
        currentDictionary().retry
      );

      button.type = "button";
      button.dataset.projectsRetry = "true";

      status.appendChild(document.createTextNode(" "));
      status.appendChild(button);
    }

    projectsGrid.replaceChildren(status);
  }

  function renderProjects() {
    if (!projectsGrid) return;

    const projectCount = $("#statProjectCount");
    if (projectCount) {
      projectCount.textContent = String(projectsData.length);
    }

    projectsGrid.replaceChildren();

    if (!projectsData.length) {
      projectsGrid.appendChild(
        makeElement(
          "p",
          "projects-status",
          currentDictionary().noProjects
        )
      );

      return;
    }

    projectsData.forEach(project => {
      const card = makeElement(
        "article",
        "project-card reveal"
      );

      const visual = makeProjectVisual(project);
      const content = makeElement(
        "div",
        "project-content"
      );

      const title = makeElement(
        "h2",
        "",
        currentProjectText(
          project,
          "title_ar",
          "title_en"
        )
      );

      const description = makeElement(
        "p",
        "",
        currentProjectText(
          project,
          "description_ar",
          "description_en"
        )
      );

      const categoryText = currentProjectText(
        project,
        "category_ar",
        "category_en"
      );

      if (categoryText) {
        const tags = makeElement(
          "div",
          "project-tags"
        );

        tags.appendChild(
          makeElement("span", "", categoryText)
        );

        content.appendChild(tags);
      }

      content.append(title, description);

      const detailsType = String(
        project.details_type || ""
      ).toLowerCase();

      if (detailsType === "modal") {
        const button = makeElement(
          "button",
          "project-link",
          currentDictionary().viewDetails
        );

        button.type = "button";
        button.dataset.projectId = String(project.id);
        button.dataset.projectAction = "details";

        const arrow = makeElement("span", "", "↗");
        arrow.setAttribute("aria-hidden", "true");

        button.appendChild(arrow);
        content.appendChild(button);
      } else {
        const actions = makeProjectActions(project);

        if (actions.childNodes.length) {
          content.appendChild(actions);
        }
      }

      card.append(visual, content);
      projectsGrid.appendChild(card);
    });

    refreshReveal();
  }

  async function loadProjects(forceRetry = false) {
    if (!projectsGrid || projectsLoading) return;

    if (projectsLoaded && !forceRetry) {
      renderProjects();
      return;
    }

    if (!projectsLoaded) {
      const cachedProjects = readCachedProjects();

      if (cachedProjects) {
        projectsData = cachedProjects;
        projectsLoaded = true;
        renderProjects();
      }
    }

    projectsLoading = true;

    try {
      const response = await fetch(
        "/api/health?resource=projects",
        {
          method: "GET",
          headers: {
            Accept: "application/json"
          },
          cache: "default",
          credentials: "same-origin"
        }
      );

      if (!response.ok) {
        throw new Error(
          `Projects request failed: ${response.status}`
        );
      }

      const contentType =
        response.headers.get("content-type") || "";

      if (!contentType.includes("application/json")) {
        throw new Error("Invalid response content type.");
      }

      const result = await response.json();

      if (
        !result ||
        result.success !== true ||
        !Array.isArray(result.projects)
      ) {
        throw new Error("Invalid projects response.");
      }

      projectsData = result.projects.filter(project =>
        project &&
        typeof project === "object" &&
        !Array.isArray(project) &&
        project.is_visible !== false
      );

      projectsLoaded = true;
      saveCachedProjects(projectsData);
      renderProjects();

    } catch (error) {
      console.error("Projects loading error:", error);

      if (!projectsLoaded) {
        showProjectsStatus(
          currentDictionary().projectsError,
          true
        );
      }

    } finally {
      projectsLoading = false;
    }
  }

  /* LANGUAGE */

  const languageToggle = $("#languageToggle");
  const themeToggle = $("#themeToggle");

  function translateElement(element, value) {
    if (!element || typeof value !== "string") return;

    const walker = document.createTreeWalker(
      element,
      NodeFilter.SHOW_TEXT
    );

    let firstTextNode = null;
    let node;

    while ((node = walker.nextNode())) {
      if (!node.nodeValue.trim()) continue;

      if (!firstTextNode) {
        firstTextNode = node;
      } else {
        node.nodeValue = "";
      }
    }

    if (firstTextNode) {
      firstTextNode.nodeValue = value;
    } else if (!element.children.length) {
      element.textContent = value;
    } else {
      element.insertBefore(
        document.createTextNode(value),
        element.firstChild
      );
    }
  }

  function updateMenuAccessibility() {
    const menuBtn = $("#menuBtn");

    if (!menuBtn) return;

    const isOpen = body.classList.contains("menu-open");
    const dictionary = currentDictionary();

    menuBtn.setAttribute(
      "aria-expanded",
      String(isOpen)
    );

    menuBtn.setAttribute(
      "aria-label",
      isOpen
        ? dictionary.closeMenu
        : dictionary.openMenu
    );
  }

  function setLanguage(language) {
    const lang = translations[language]
      ? language
      : "ar";

    const dictionary = translations[lang];

    html.lang = lang;
    html.dir = lang === "ar" ? "rtl" : "ltr";

    $$("[data-i18n]").forEach(element => {
      const key = element.dataset.i18n;

      if (
        Object.prototype.hasOwnProperty.call(
          dictionary,
          key
        )
      ) {
        translateElement(element, dictionary[key]);
      }
    });

    const formLabels = {
      contactName: dictionary.nameLabel,
      contactEmail: dictionary.emailLabel,
      contactSubject: dictionary.subjectLabel,
      contactMessage: dictionary.messageLabel
    };

    Object.entries(formLabels).forEach(([id, value]) => {
      const label = $(`label[for="${id}"]`);

      if (label) {
        label.textContent = value;
      }
    });

    const contactText = $(".contact-intro p");

    if (contactText) {
      contactText.textContent = dictionary.contactText;
    }

    if (languageToggle) {
      languageToggle.textContent =
        lang === "ar" ? "EN" : "عربي";

      languageToggle.setAttribute(
        "aria-label",
        dictionary.switchLanguage
      );

      languageToggle.title =
        dictionary.switchLanguage;

      languageToggle.setAttribute(
        "aria-pressed",
        String(lang === "en")
      );
    }

    if (themeToggle) {
      themeToggle.setAttribute(
        "aria-label",
        dictionary.changeTheme
      );

      themeToggle.title = dictionary.changeTheme;
    }

    updateMenuAccessibility();

    document.title = lang === "ar"
      ? "M.A.S.H CYVEX | Freelance Frontend Developer & Cybersecurity"
      : "M.A.S.H CYVEX | Freelance Frontend Developer & Cybersecurity";

    const description = $(
      'meta[name="description"]'
    );

    if (description) {
      description.content = lang === "ar"
        ? "M.A.S.H CYVEX — مطور واجهات ويب وباحث في الأمن السيبراني. استكشف المشاريع والمهارات والأعمال التقنية."
        : "M.A.S.H CYVEX — Freelance Frontend Developer, Cybersecurity Enthusiast, Network Security, and Vulnerability Research.";
    }

    const ogLocale = $(
      'meta[property="og:locale"]'
    );

    if (ogLocale) {
      ogLocale.content =
        lang === "ar" ? "ar_EG" : "en_US";
    }

    safeStorage.set("mash-language", lang);

    if (projectsLoaded) {
      renderProjects();
    } else if (projectsLoading) {
      showProjectsStatus(
        dictionary.projectsLoading
      );
    } else if (
      projectsGrid &&
      projectsGrid.querySelector("[data-projects-retry]")
    ) {
      showProjectsStatus(
        dictionary.projectsError,
        true
      );
    }
  }

  languageToggle?.addEventListener("click", () => {
    setLanguage(
      html.lang === "ar" ? "en" : "ar"
    );
  });

   /* THEME */

  function setTheme(theme) {
    const selectedTheme =
      theme === "light" ? "light" : "dark";

    html.dataset.theme = selectedTheme;

    if (themeToggle) {
      themeToggle.textContent =
        selectedTheme === "dark" ? "☀️" : "🌙";

      const dictionary = currentDictionary();

      themeToggle.setAttribute(
        "aria-label",
        dictionary.changeTheme
      );

      themeToggle.title = dictionary.changeTheme;

      themeToggle.setAttribute(
        "aria-pressed",
        String(selectedTheme === "light")
      );
    }

    safeStorage.set("mash-theme", selectedTheme);
  }

  themeToggle?.addEventListener("click", () => {
    setTheme(
      html.dataset.theme === "dark"
        ? "light"
        : "dark"
    );
  });

  /* SIDEBAR */

  const menuBtn = $("#menuBtn");
  const sidebar = $("#sidebar");
  const overlay = $("#overlay");

  function openSidebar() {
    body.classList.add("menu-open");

    sidebar?.classList.add("open");
    overlay?.classList.add("show");

    updateMenuAccessibility();
  }

  function closeSidebar() {
    body.classList.remove("menu-open");

    sidebar?.classList.remove("open");
    overlay?.classList.remove("show");

    updateMenuAccessibility();
  }

  menuBtn?.addEventListener("click", () => {
    body.classList.contains("menu-open")
      ? closeSidebar()
      : openSidebar();
  });

  overlay?.addEventListener("click", closeSidebar);

  /* NAVIGATION */

  const pages = $$(".page");
  const navLinks = $$(".nav-link");
  const pageLinks = $$("[data-page]");

  function showPage(pageId, updateHash = true) {
    const target = document.getElementById(pageId);

    if (
      !target ||
      !target.classList.contains("page")
    ) {
      return;
    }

    pages.forEach(page => {
      page.classList.toggle(
        "active",
        page.id === pageId
      );
    });

    navLinks.forEach(link => {
      const active = link.dataset.page === pageId;

      link.classList.toggle("active", active);

      if (active) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    if (updateHash) {
      const nextUrl = `#${encodeURIComponent(pageId)}`;

      if (window.location.hash !== nextUrl) {
        history.pushState(
          { page: pageId },
          "",
          nextUrl
        );
      }
    }

    closeSidebar();

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });

    refreshReveal();
    animateSkills(target);

    if (pageId === "projects") {
      loadProjects();
    }
  }

  pageLinks.forEach(link => {
    link.addEventListener("click", event => {
      const pageId = link.dataset.page;

      if (!pageId) return;

      event.preventDefault();
      showPage(pageId);
    });
  });

  function handleHashNavigation() {
    let pageId = "";

    try {
      pageId = decodeURIComponent(
        window.location.hash.slice(1)
      );
    } catch {
      pageId = "";
    }

    const validPage = pages.some(
      page => page.id === pageId
    );

    showPage(
      validPage ? pageId : "home",
      false
    );
  }

  window.addEventListener(
    "hashchange",
    handleHashNavigation
  );

  window.addEventListener(
    "popstate",
    handleHashNavigation
  );

  /* MODALS */

  let previousFocus = null;

  function getModals() {
    return $$(".modal");
  }

  function getFocusableElements(container) {
    return $$(
      [
        "a[href]",
        "button:not([disabled])",
        "input:not([disabled])",
        "textarea:not([disabled])",
        "select:not([disabled])",
        '[tabindex]:not([tabindex="-1"])'
      ].join(","),
      container
    ).filter(element =>
      element.offsetParent !== null &&
      !element.hasAttribute("hidden")
    );
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);

    if (
      !modal ||
      !modal.classList.contains("modal")
    ) {
      return;
    }

    previousFocus = document.activeElement;

    getModals().forEach(item => {
      item.classList.remove("active", "show");
      item.setAttribute("aria-hidden", "true");
    });

    modal.classList.add("show", "active");
    modal.setAttribute("aria-hidden", "false");

    body.classList.add("modal-open");

    const closeButton = $(
      '[data-action="close-modal"]',
      modal
    );

    const firstFocusable =
      getFocusableElements(modal)[0];

    (closeButton || firstFocusable || modal).focus();
  }

  function closeModal(modal) {
    if (!modal) return;

    modal.classList.remove("active", "show");
    modal.setAttribute("aria-hidden", "true");

    const anotherOpen = getModals().some(item =>
      item.classList.contains("active") ||
      item.classList.contains("show")
    );

    if (!anotherOpen) {
      body.classList.remove("modal-open");

      if (
        previousFocus &&
        typeof previousFocus.focus === "function" &&
        previousFocus.isConnected
      ) {
        previousFocus.focus();
      }

      previousFocus = null;
    }
  }

  function closeAllModals() {
    const activeModal = getModals().find(modal =>
      modal.classList.contains("active") ||
      modal.classList.contains("show")
    );

    if (activeModal) {
      closeModal(activeModal);
    }
  }

  /* ACTIONS — EVENT DELEGATION */

  document.addEventListener("click", event => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const retryButton = target.closest(
      "[data-projects-retry]"
    );

    if (retryButton) {
      loadProjects(true);
      return;
    }

    const closeButton = target.closest(
      '[data-action="close-modal"]'
    );

    if (closeButton) {
      closeModal(closeButton.closest(".modal"));
      return;
    }

    const projectButton = target.closest(
      '[data-project-action="details"]'
    );

    if (projectButton) {
      const project = projectsData.find(item =>
        String(item.id) ===
        projectButton.dataset.projectId
      );

      if (project) {
        openProjectDetails(project);
      }
    }
  });

  getModals().forEach(modal => {
    modal.addEventListener("click", event => {
      if (event.target === modal) {
        closeModal(modal);
      }
    });
  });

  /* KEYBOARD ACCESSIBILITY */

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeAllModals();
      closeSidebar();
      return;
    }

    if (
      event.key !== "Tab" ||
      !body.classList.contains("modal-open")
    ) {
      return;
    }

    const activeModal = getModals().find(modal =>
      modal.classList.contains("active")
    );

    if (!activeModal) return;

    const focusable =
      getFocusableElements(activeModal);

    if (!focusable.length) {
      event.preventDefault();
      activeModal.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (
      event.shiftKey &&
      document.activeElement === first
    ) {
      event.preventDefault();
      last.focus();

    } else if (
      !event.shiftKey &&
      document.activeElement === last
    ) {
      event.preventDefault();
      first.focus();
    }
  });

  /* WHATSAPP APP SELECTION */

  const whatsappFloat = $("#whatsappFloat");
  const whatsappModal = $("#whatsappModal");

  const whatsappAppButtons = $$(
    "[data-whatsapp-app]"
  );

  whatsappFloat?.addEventListener("click", () => {
    openModal("whatsappModal");
  });

  whatsappAppButtons.forEach(button => {
    button.addEventListener("click", () => {
      const app = button.dataset.whatsappApp;

      if (
        app !== "business" &&
        app !== "messenger"
      ) {
        return;
      }

      button.disabled = true;
      button.setAttribute("aria-busy", "true");

      closeModal(whatsappModal);

      window.location.assign(
        `/api/health?app=${encodeURIComponent(app)}`
      );
    });
  });

   /* REVEAL ANIMATIONS */

  let revealObserver = null;

  function refreshReveal() {
    const elements = $$(".reveal");

    if (!("IntersectionObserver" in window)) {
      elements.forEach(element => {
        element.classList.add("visible");
      });

      return;
    }

    revealObserver?.disconnect();

    revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -30px 0px"
      }
    );

    elements.forEach(element => {
      if (!element.classList.contains("visible")) {
        revealObserver.observe(element);
      }
    });
  }

  /* SKILLS ANIMATION */

  const animatedSkills = new WeakSet();

  function animateSkills(container = document) {
    $$(".skill-progress", container).forEach(skill => {
      if (animatedSkills.has(skill)) return;

      const progress = Number(skill.dataset.progress);

      if (!Number.isFinite(progress)) return;

      const safeProgress = Math.min(
        100,
        Math.max(0, progress)
      );

      const finalScale = safeProgress / 100;

      skill.dataset.progress = String(safeProgress);

      skill.classList.add("progress-ready");

      skill.setAttribute(
        "aria-valuenow",
        String(safeProgress)
      );

      if (
        window.matchMedia?.(
          "(prefers-reduced-motion: reduce)"
        ).matches ||
        typeof skill.animate !== "function"
      ) {
        skill.style.setProperty(
          "--progress-scale",
          String(finalScale)
        );

        animatedSkills.add(skill);
        return;
      }

      skill.animate(
        [
          { transform: "scaleX(0)" },
          { transform: `scaleX(${finalScale})` }
        ],
        {
          duration: 900,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards"
        }
      );

      animatedSkills.add(skill);
    });
  }

  /* PROFILE IMAGE FALLBACK */

  const profileImage = $(".profile-image");
  const profileFallback = $(".profile-fallback");

  if (profileImage && profileFallback) {
    const showFallback = () => {
      profileImage.classList.add("is-unavailable");
      profileFallback.classList.add("is-visible");
    };

    profileImage.addEventListener(
      "error",
      showFallback
    );

    if (
      profileImage.complete &&
      profileImage.naturalWidth === 0
    ) {
      showFallback();
    }
  }

  /* INITIALIZATION */

  function initialize() {
    const savedLanguage = safeStorage.get(
      "mash-language",
      "ar"
    );

    const savedTheme = safeStorage.get(
      "mash-theme",
      html.dataset.theme || "dark"
    );

    setTheme(savedTheme);
    setLanguage(savedLanguage);

    const initialPage = (() => {
      try {
        return decodeURIComponent(
          window.location.hash.slice(1)
        );
      } catch {
        return "";
      }
    })();

    const pageExists = pages.some(
      page => page.id === initialPage
    );

    const selectedPage = pageExists
      ? initialPage
      : "home";

    showPage(selectedPage, false);

    refreshReveal();
    animateSkills(document);

    // Fetch projects before the visitor opens the projects section.
    // Cached projects render immediately; the request refreshes them in the background.
    loadProjects(true);
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initialize,
      { once: true }
    );
  } else {
    initialize();
  }

})();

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
    const robotImage = el("img","cyvex-chat-robot");
    robotImage.src = "/assets/cyvex-assistant.svg?v=1";
    robotImage.alt = "";
    robotImage.setAttribute("aria-hidden","true");
    robotImage.decoding = "async";
    launcher.appendChild(robotImage);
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
    const t = () => en() ? data.en : data.ar;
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
    const open = () => { panel.hidden=false; launcher.setAttribute("aria-expanded","true"); input.focus(); };
    const shut = () => { panel.hidden=true; launcher.setAttribute("aria-expanded","false"); launcher.focus(); };
    const submit = value => {
      const now=Date.now(); recent=recent.filter(ts=>now-ts<60000);
      if (recent.length>=8) {
        addMessage(en()?"Please wait before asking again.":"انتظر قليلًا قبل إرسال سؤال آخر.","bot"); return;
      }
      recent.push(now); addMessage(value,"user");
      addMessage(t()[answerKey(value)]||t().fallback,"bot");
    };
    refresh(); addMessage(t().welcome,"bot");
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
      addMessage(b.textContent,"user"); addMessage(t()[b.dataset.topic]||t().fallback,"bot");
    });
    document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!panel.hidden)shut();});
    new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  };
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
