"use client";
import { useEffect, useState, type FormEvent } from "react";
import Script from "next/script";
const data = {
 ar: {
  nav:["الرئيسية","الخدمات","المشاريع","منهجية العمل","تواصل"], eyebrow:"BUILD • SECURE • INNOVATE",
  title:"نبني تجارب رقمية",accent:"ونضع الأمان في الأساس.",
  intro:"M.A.S.H CYVEX علامة تقنية مستقلة تجمع بين تطوير الويب والاهتمام بأمن التطبيقات والشبكات — من الفكرة إلى تجربة عملية واضحة.",
  servicesTitle:"مجالات العمل",servicesSub:"حلول عملية، بدون ادعاءات أكبر من التنفيذ.",
  services:[["01","تطوير الويب","واجهات حديثة ومتجاوبة وتجارب استخدام واضحة على الهاتف والكمبيوتر."],["02","أمن تطبيقات الويب","مراجعة الإعدادات والواجهات ونقاط الإدخال وتوثيق الملاحظات الأمنية القابلة للتحقق."],["03","أمن الشبكات","مراجعة إعدادات الشبكات وبيئات الاختبار المصرح بها وتحسين ممارسات الحماية."]],
  projectsTitle:"مشاريع مختارة",projectsSub:"نماذج من أعمال وتطبيقات تقنية.",
  projects:[["M.A.S.H CYVEX","Portfolio & Security","الموقع الرسمي ولوحة الإدارة وواجهات API."],["TEK LIVE","Workspace Dashboard","لوحة عمل داخلية لإدارة مساحة حسابات."],["VELORA ESTATES","Real Estate Experience","واجهة عقارية تجريبية بهوية بصرية سينمائية."]],
  method:"طريقة العمل",steps:[["01","نفهم الهدف"],["02","نحدد النطاق"],["03","نبني ونختبر"],["04","نسلّم بتوثيق واضح"]],
  contactTitle:"عندك مشروع أو موقع يحتاج مراجعة؟",contactSub:"ابعت تفاصيل مختصرة، ونحدد المطلوب والنطاق قبل أي تنفيذ.",contact:"تواصل عبر البريد",lang:"EN"
 },
 en:{
  nav:["Home","Services","Projects","Process","Contact"],eyebrow:"BUILD • SECURE • INNOVATE",
  title:"We build digital experiences",accent:"with security at the core.",
  intro:"M.A.S.H CYVEX is an independent technology brand focused on web development and practical application and network security.",
  servicesTitle:"What we do",servicesSub:"Practical work, without claims beyond what is delivered.",
  services:[["01","Web Development","Modern responsive interfaces and clear user experiences across devices."],["02","Web Application Security","Reviewing configurations, interfaces, and input surfaces; documenting verifiable findings."],["03","Network Security","Reviewing home networks or authorized test environments and improving security practices."]],
  projectsTitle:"Selected projects",projectsSub:"A selection of technical work and product concepts.",
  projects:[["M.A.S.H CYVEX","Portfolio & Security","Official portfolio, admin dashboard, and APIs."],["TEK LIVE","Workspace Dashboard","An internal workspace for managing connected accounts."],["VELORA ESTATES","Real Estate Experience","A real-estate demo with a cinematic visual identity."]],
  method:"How we work",steps:[["01","Understand the goal"],["02","Define the scope"],["03","Build and test"],["04","Deliver with clear notes"]],
  contactTitle:"Have a project or a site that needs a review?",contactSub:"Send a short brief. We define scope before implementation.",contact:"Contact by email",lang:"عربي"
 }
} as const;
export default function HomePage(){
 const [lang,setLang]=useState<"ar"|"en">("ar"),[open,setOpen]=useState(false);
 const t=data[lang],rtl=lang==="ar";
 const [sending,setSending]=useState(false),[status,setStatus]=useState("");
 useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=rtl?"rtl":"ltr";},[lang,rtl]);
 async function submitContact(event:FormEvent<HTMLFormElement>){event.preventDefault();if(sending)return;setSending(true);setStatus("");const form=new FormData(event.currentTarget);const payload=Object.fromEntries(form.entries());try{const response=await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify(payload)});const result=await response.json().catch(()=>({}));if(!response.ok||result.success!==true)throw new Error(response.status===429?"rate":response.status===503?"unavailable":"failed");event.currentTarget.reset();setStatus(rtl?"تم إرسال رسالتك بنجاح.":"Your message was sent successfully.");}catch(error){const message=error instanceof Error?error.message:"failed";setStatus(message==="rate"?(rtl?"طلبات كثيرة. حاول لاحقًا.":"Too many requests. Try later."):message==="unavailable"?(rtl?"خدمة الإرسال غير متاحة مؤقتًا.":"Sending service is temporarily unavailable."): (rtl?"تعذر إرسال الرسالة. حاول مرة أخرى.":"Could not send the message. Please try again."));}finally{setSending(false);}}
 return <main className={rtl?"site rtl":"site ltr"} dir={rtl?"rtl":"ltr"}>
  <div className="ambient red"/><div className="ambient blue"/>
  <header className="topbar"><a className="brand" href="#home"><span>M.A.S.H</span><b>CYVEX</b></a>
   <button className="menu-toggle" onClick={()=>setOpen(!open)} aria-expanded={open} aria-label="Toggle navigation">☰</button>
   <nav className={open?"nav nav-open":"nav"}>{t.nav.map((x,i)=><a key={x} href={["#home","#services","#projects","#process","#contact"][i]} onClick={()=>setOpen(false)}>{x}</a>)}</nav>
   <button className="lang" onClick={()=>setLang(rtl?"en":"ar")}>{t.lang}</button>
  </header>
  <section className="hero wrap" id="home"><div className="hero-copy"><p className="eyebrow"><i/>{t.eyebrow}</p><h1>{t.title}<br/><em>{t.accent}</em></h1><p className="intro">{t.intro}</p>
   <div className="actions"><a className="button primary" href="#projects">{rtl?"استكشف المشاريع":"Explore projects"} <span>↗</span></a><a className="button ghost" href="#contact">{rtl?"ابدأ محادثة":"Start a conversation"}</a></div>
   <p className="micro">{rtl?"تطوير ويب • أمن تطبيقات • أمن شبكات":"Web Development • Application Security • Network Security"}</p>
  </div><div className="hero-art"><div className="orbit one"/><div className="orbit two"/><div className="core"><strong>M.A.S.H</strong><b>CYVEX</b><small>SECURE BY DESIGN</small></div><span className="float red-label">WEB / BUILD</span><span className="float blue-label">SECURITY / REVIEW</span><i className="cross c1">+</i><i className="cross c2">+</i></div></section>
  <section className="section wrap" id="services"><div className="section-head"><div><p className="kicker">01 / CAPABILITIES</p><h2>{t.servicesTitle}</h2></div><p>{t.servicesSub}</p></div><div className="service-grid">{t.services.map(([n,h,p])=><article className="service-card" key={n}><span className="number">{n}</span><h3>{h}</h3><p>{p}</p><i/></article>)}</div></section>
  <section className="section wrap" id="projects"><div className="section-head"><div><p className="kicker">02 / SELECTED WORK</p><h2>{t.projectsTitle}</h2></div><p>{t.projectsSub}</p></div><div className="project-grid">{t.projects.map(([n,k,p],i)=><article className="project-card" key={n}><div className={"project-visual v"+i}><span>0{i+1}</span><strong>{n}</strong><small>{k}</small></div><div className="project-info"><h3>{n}</h3><p>{p}</p></div></article>)}</div></section>
  <section className="section wrap" id="process"><div className="section-head"><div><p className="kicker">03 / METHOD</p><h2>{t.method}</h2></div></div><div className="steps">{t.steps.map(([n,s])=><div className="step" key={n}><span>{n}</span><b>{s}</b></div>)}</div></section>
  <section className="contact wrap" id="contact"><div className="contact-copy"><p className="kicker">04 / CONTACT</p><h2>{t.contactTitle}</h2><p>{t.contactSub}</p></div><form className="contact-form" onSubmit={submitContact}>
   <label>{rtl?"الاسم":"Name"}<input name="name" required maxLength={100} autoComplete="name"/></label>
   <label>{rtl?"البريد الإلكتروني":"Email"}<input name="email" type="email" required maxLength={254} autoComplete="email"/></label>
   <label>{rtl?"رقم الهاتف":"Phone"}<input name="phone" type="tel" required maxLength={32} autoComplete="tel"/></label>
   <label>{rtl?"الموضوع (اختياري)":"Subject (optional)"}<input name="subject" maxLength={200}/></label>
   <label className="full-field">{rtl?"الرسالة":"Message"}<textarea name="message" required minLength={10} maxLength={5000} rows={5}/></label>
   <label className="honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
   <button className="button primary" type="submit" disabled={sending}>{sending?(rtl?"جارٍ الإرسال...":"Sending..."):t.contact+" ↗"}</button>
   <p className="form-status" role="status" aria-live="polite">{status}</p>
  </form></section>
  <Script src="/chatbot.js?v=6" strategy="afterInteractive" />
  <footer className="footer wrap"><a className="brand" href="#home"><span>M.A.S.H</span><b>CYVEX</b></a><p>BUILD • SECURE • INNOVATE</p><span>© {new Date().getFullYear()}</span></footer>
 </main>
}
