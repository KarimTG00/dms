// ---------------------------------------------------------------
// CONFIGURATION : adresse qui reçoit les demandes (POST, JSON).
// Exemple : "https://mon-serveur.fr/api/contact" ou un webhook.
// Tant qu'elle est vide, rien n'est envoyé : le JSON s'affiche à l'écran.
const ENDPOINT =
  "https://karim-tito.app.n8n.cloud/webhook-test/b2c27d23-6361-4c11-8f72-bf81cb9f0e89";
const SOURCE = "site_agence_pixel";
// ---------------------------------------------------------------

const $ = (s) => document.querySelector(s);

// Menu mobile
const burger = $(".burger"),
  menu = $("#menu");
const toggleMenu = (open) => {
  menu.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", open);
};
burger.addEventListener("click", () =>
  toggleMenu(!menu.classList.contains("open")),
);
menu.addEventListener(
  "click",
  (e) => e.target.closest("a") && toggleMenu(false),
);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.classList.contains("open")) {
    toggleMenu(false);
    burger.focus();
  }
});

// Ondes irisées de l'image d'accueil
const group = $(".waves g");
const strands = Array.from({ length: 20 }, (_, i) => {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("stroke-width", i % 4 ? 1.2 : 3);
  p.setAttribute("opacity", i % 4 ? 0.5 : 0.85);
  return group.appendChild(p);
});
const drawWaves = (t) =>
  strands.forEach((p, i) => {
    let d = "";
    for (let x = -10; x <= 610; x += 10) {
      const fade = Math.sin((Math.PI * (x + 60)) / 720);
      const y =
        46 +
        i * 8.5 +
        fade * 34 * Math.sin(x / 27 + i * 0.13 + t) +
        16 * Math.sin(x / 90 - i * 0.2 + t * 0.6);
      d += (d ? "L" : "M") + x + " " + y.toFixed(1);
    }
    p.setAttribute("d", d);
  });
drawWaves(0);
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let visible = true;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
  }).observe($(".hero-img"));
  const loop = (ms) => {
    if (visible) drawWaves(ms / 2200);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// « Demander un devis » présélectionne le service
const form = $("#contact-form"),
  statusBox = $("#status");
document.querySelectorAll("[data-service]").forEach((a) =>
  a.addEventListener("click", () => {
    form.service.value = a.dataset.service;
    setError(form.service, "");
  }),
);

// Validation
const normalizeUrl = (v) =>
  !v || /^https?:\/\//i.test(v) ? v : "https://" + v;
const isUrl = (v) => {
  try {
    return /^[^\s.]+(\.[^\s.]+)+$/.test(new URL(v).hostname);
  } catch {
    return false;
  }
};
const REQUIRED = {
  service: "Choisissez un service.",
  budget: "Choisissez un budget.",
  name: "Indiquez votre nom.",
  email: "Indiquez votre adresse e-mail.",
  company: "Indiquez le nom de votre entreprise.",
};
function errorFor(el) {
  const v = el.value.trim();
  if (REQUIRED[el.name] && !v) return REQUIRED[el.name];
  if (el.name === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v))
    return "Cette adresse e-mail semble incomplète, par exemple nom@entreprise.fr.";
  if (el.name === "website" && v && !isUrl(normalizeUrl(v)))
    return "Cette adresse web semble incomplète, par exemple www.entreprise.fr.";
  return "";
}
function setError(el, msg) {
  const id = el.id + "-error";
  let box = document.getElementById(id);
  if (!msg) {
    box?.remove();
    el.removeAttribute("aria-invalid");
    el.removeAttribute("aria-describedby");
    return;
  }
  if (!box) {
    box = Object.assign(document.createElement("p"), {
      id,
      className: "error",
    });
    el.after(box);
  }
  box.textContent = msg;
  el.setAttribute("aria-invalid", "true");
  el.setAttribute("aria-describedby", id);
}
const fields = [...form.querySelectorAll("input, select, textarea")];
fields.forEach((el) =>
  el.addEventListener("input", () => {
    if (el.hasAttribute("aria-invalid")) setError(el, errorFor(el));
  }),
);

// Données envoyées
function buildPayload() {
  const val = (n) => form.elements[n].value.trim();
  const label = (n) => form.elements[n].selectedOptions[0].textContent.trim();
  return {
    name: val("name"),
    email: val("email"),
    company: val("company"),
    website: normalizeUrl(val("website")),
    service: val("service"),
    service_label: label("service"),
    budget: val("budget"),
    budget_label: label("budget"),
    message: val("message"),
    source: SOURCE,
    page_url: location.href,
    submitted_at: new Date().toISOString(),
  };
}

function showStatus(text, { error = false, json } = {}) {
  statusBox.className = "wide status" + (error ? " ko" : "");
  statusBox.textContent = text;
  if (json) {
    const pre = document.createElement("pre");
    pre.textContent = JSON.stringify(json, null, 2);
    statusBox.append(pre);
  }
  statusBox.focus({ preventScroll: true });
  statusBox.scrollIntoView({ block: "nearest" });
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  statusBox.textContent = "";
  fields.forEach((el) => setError(el, errorFor(el)));
  const firstBad = fields.find((el) => el.hasAttribute("aria-invalid"));
  if (firstBad) return firstBad.focus();

  const payload = buildPayload();
  if (!ENDPOINT) {
    return showStatus(
      "Mode test : rien n’a été envoyé. Renseignez ENDPOINT dans js/main.js pour recevoir ces données.",
      { json: payload },
    );
  }
  const btn = form.querySelector("button");
  btn.disabled = true;
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    form.reset();
    showStatus(
      "Merci, votre demande est bien envoyée. Nous vous répondrons par e-mail.",
    );
  } catch (err) {
    console.error(err);
    showStatus(
      "Votre demande n’a pas pu être envoyée. Vérifiez votre connexion, puis réessayez : vos réponses sont conservées.",
      { error: true },
    );
  } finally {
    btn.disabled = false;
  }
});
