// ═══════════════════════════════════════════════════════════════════════════════
// patientHistoryCompletion.js
// Historique des patients : sauvegarde chaque patient sélectionné dans
// le champ "Trouver un patient" et permet de le ré-sélectionner depuis
// une sidebar à droite du formulaire.
// ══════════════════════════════════════════════════════════════════════════════

const ph_storage = (typeof browser !== "undefined" ? browser : chrome).storage
  .local;

const PH_KEY = "patientHistory";
const MAX_HISTORY = 20;

// Structure d'une entrée : { id: "217-1118", label: "Monsieur/Madame X (217-1118)", date: timestamp }

// ── Stockage ──────────────────────────────────────────────────────────────────

async function ph_getHistory() {
  const data = await ph_storage.get({ [PH_KEY]: [] });
  return Array.isArray(data[PH_KEY]) ? data[PH_KEY] : [];
}

async function ph_addToHistory(entry) {
  const history = await ph_getHistory();
  const idx = history.findIndex((h) => h.id === entry.id);
  if (idx !== -1) history.splice(idx, 1); // déplace en tête
  history.unshift(entry);
  if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
  await ph_storage.set({ [PH_KEY]: history });
}

async function ph_removeFromHistory(id) {
  const history = await ph_getHistory();
  const filtered = history.filter((h) => h.id !== id);
  await ph_storage.set({ [PH_KEY]: filtered });
}

// ── Parsing du libellé patient "Nom (ID)" ────────────────────────────────────

function ph_parseLabel(label) {
  if (!label) return null;
  const m = label.trim().match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (!m) return null;
  return {
    label: label.trim(),
    id: m[2].trim(),
    name: m[1].trim(),
  };
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

function ph_buildSidebar(findPatientInput) {
  const sidebar = document.createElement("div");
  sidebar.className = "ph-sidebar";
  sidebar.id = "ph-sidebar";

  // Header
  const header = document.createElement("div");
  header.className = "ph-header";

  const title = document.createElement("span");
  title.className = "ph-title";
  title.textContent = "📋 Historique patients";

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "ph-close-btn";
  closeBtn.textContent = "✕";
  closeBtn.addEventListener("click", ph_closeSidebar);

  header.appendChild(title);
  header.appendChild(closeBtn);

  // Liste
  const list = document.createElement("div");
  list.className = "ph-list";
  list.id = "ph-list";

  const empty = document.createElement("div");
  empty.className = "ph-empty-msg";
  empty.textContent = "Aucun patient dans l'historique";
  list.appendChild(empty);

  // Actions
  const actions = document.createElement("div");
  actions.className = "ph-actions";

  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "ph-btn ph-btn--clear";
  clearBtn.textContent = "Tout effacer";
  clearBtn.addEventListener("click", async () => {
    await ph_storage.set({ [PH_KEY]: [] });
    ph_renderList(list, findPatientInput);
  });

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "ph-btn ph-btn--cancel";
  cancelBtn.textContent = "Fermer";
  cancelBtn.addEventListener("click", ph_closeSidebar);

  actions.appendChild(clearBtn);
  actions.appendChild(cancelBtn);

  sidebar.appendChild(header);
  sidebar.appendChild(list);
  sidebar.appendChild(actions);

  document.body.appendChild(sidebar);
  requestAnimationFrame(() => sidebar.classList.add("ph-sidebar--open"));

  const escHandler = (e) => {
    if (e.key === "Escape") {
      ph_closeSidebar();
      document.removeEventListener("keydown", escHandler);
    }
  };
  document.addEventListener("keydown", escHandler);
  sidebar._escHandler = escHandler;

  ph_renderList(list, findPatientInput);
  return sidebar;
}

function ph_renderList(list, findPatientInput) {
  list.innerHTML = "";

  ph_getHistory().then((history) => {
    if (history.length === 0) {
      const empty = document.createElement("div");
      empty.className = "ph-empty-msg";
      empty.textContent = "Aucun patient dans l'historique";
      list.appendChild(empty);
      return;
    }

    for (const entry of history) {
      const item = document.createElement("div");
      item.className = "ph-item";

      const info = document.createElement("div");
      info.className = "ph-item-info";

      const label = document.createElement("span");
      label.className = "ph-item-label";
      label.textContent = entry.label;

      const id = document.createElement("span");
      id.className = "ph-item-id";
      id.textContent = entry.id;

      info.appendChild(label);
      info.appendChild(id);

      const btns = document.createElement("div");
      btns.className = "ph-item-btns";

      const selectBtn = document.createElement("button");
      selectBtn.type = "button";
      selectBtn.className = "ph-btn ph-btn--select";
      selectBtn.textContent = "Sélectionner";
      selectBtn.addEventListener("click", async () => {
        ph_selectPatient(entry, findPatientInput);
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "ph-btn ph-btn--remove";
      removeBtn.textContent = "✕";
      removeBtn.title = "Supprimer";
      removeBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        await ph_removeFromHistory(entry.id);
        ph_renderList(list, findPatientInput);
      });

      btns.appendChild(selectBtn);
      btns.appendChild(removeBtn);

      item.appendChild(info);
      item.appendChild(btns);
      list.appendChild(item);
    }
  });
}

function ph_sendEnter(input) {
  const enterEvents = ["keydown", "keypress", "keyup"];
  for (const type of enterEvents) {
    input.dispatchEvent(
      new KeyboardEvent(type, {
        key: "Enter",
        code: "Enter",
        keyCode: 13,
        which: 13,
        bubbles: true,
        cancelable: true,
      }),
    );
  }
}

// Attend que des options d'autocomplete apparaissent dans le DOM
function ph_waitForOptions(timeoutMs = 3000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const check = () => {
      const opts = document.querySelectorAll('[role="option"]');
      if (opts.length > 0) {
        resolve(true);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        resolve(false);
        return;
      }
      setTimeout(check, 100);
    };
    check();
  });
}

function ph_selectPatient(entry, findPatientInput) {
  if (!findPatientInput) return;

  const inputBase = findPatientInput.closest(".MuiInputBase-root");
  if (!inputBase) return;

  // 1) Cliquer sur le champ pour ouvrir le menu déroulant (comme un vrai clic utilisateur)
  findPatientInput.focus();
  findPatientInput.click();

  // 2) Injecter seulement l'ID du patient
  findPatientInput.value = entry.id;
  findPatientInput.dispatchEvent(new Event("input", { bubbles: true }));
  findPatientInput.dispatchEvent(new Event("change", { bubbles: true }));

  // 3) Attendre que l'autocomplete affiche au moins une option
  ph_waitForOptions(3000).then(() => {
    // 4) Valider la sélection avec Entrée
    ph_sendEnter(findPatientInput);
    findPatientInput.blur();
    ph_closeSidebar();
  });
}

function ph_closeSidebar() {
  const sidebar = document.getElementById("ph-sidebar");
  if (!sidebar) return;
  if (sidebar._escHandler) {
    document.removeEventListener("keydown", sidebar._escHandler);
  }
  sidebar.classList.remove("ph-sidebar--open");
  sidebar.addEventListener("transitionend", () => sidebar.remove(), { once: true });
}

// ── Détection du champ "Trouver un patient" ───────────────────────────────────

function ph_findPatientAutocomplete() {
  for (const el of document.querySelectorAll("input[role='combobox']")) {
    const labelEl = el.closest(".MuiInputBase-root")
      ?.querySelector("legend");
    if (labelEl && labelEl.textContent.includes("Trouver un patient")) {
      return el;
    }
  }
  // Fallback : recherche par aria-label / placeholder voisin
  for (const el of document.querySelectorAll("input[role='combobox']")) {
    const parent = el.closest(".MuiInputBase-root");
    if (!parent) continue;
    const text = parent.textContent || "";
    if (text.includes("Trouver un patient")) return el;
  }
  return null;
}

// ── Bouton déclencheur ────────────────────────────────────────────────────────

function ph_injectTriggerButton(patientInput) {
  if (document.querySelector(".ph-trigger-btn")) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "ph-trigger-btn";
  btn.title = "Historique des patients";
  btn.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10"></circle>
      <polyline points="12 6 12 12 16 14"></polyline>
    </svg>
  `;

  let sidebarOpen = false;
  btn.addEventListener("click", () => {
    if (document.getElementById("ph-sidebar")) {
      ph_closeSidebar();
      sidebarOpen = false;
    } else {
      ph_buildSidebar(patientInput);
      sidebarOpen = true;
    }
  });

  // Insère le bouton À DROITE du champ (à l'extérieur du MuiInputBase-root),
  // dans un wrapper flex row : champ | bouton Historique
  const inputBase = patientInput.closest(".MuiInputBase-root");
  if (inputBase) {
    const wrapper = document.createElement("div");
    wrapper.style.cssText = "display:flex;align-items:center;gap:6px;width:100%;";
    inputBase.parentNode.insertBefore(wrapper, inputBase);
    wrapper.appendChild(inputBase);
    wrapper.appendChild(btn);
    // Le champ prend tout l'espace disponible, le bouton reste à sa taille naturelle
    inputBase.style.flex = "1 1 0%";
    inputBase.style.minWidth = "0";
  } else {
    patientInput.parentElement?.appendChild(btn);
  }

  return btn;
}

// ── Détection du formulaire / initialisation ──────────────────────────────────

function ph_tryInit() {
  const patientInput = ph_findPatientAutocomplete();
  if (!patientInput) return;
  if (patientInput.dataset.phInited === "1") return;
  patientInput.dataset.phInited = "1";

  ph_injectTriggerButton(patientInput);

  // Sauvegarde le patient à chaque sélection (changement de valeur du combobox)
  patientInput.addEventListener("change", async () => {
    const parsed = ph_parseLabel(patientInput.value);
    if (!parsed) return;
    await ph_addToHistory(parsed);
  });
}

const ph_observer = new MutationObserver(() => {
  try {
    ph_tryInit();
  } catch (e) {
    console.warn("[patientHistory] erreur init:", e);
  }
});

ph_observer.observe(document.body, { childList: true, subtree: true });
ph_tryInit();

