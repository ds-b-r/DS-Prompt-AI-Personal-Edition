
const App = {
  mode: "quick",
  messages: [],
  currentPage: "chat",
  sending: false,

  // ==========================================
  // INICIALIZAÇÃO
  // ==========================================

  init() {
    const savedMode = window.Memory?.getSettings?.()?.mode;

    if (["quick", "expert", "deep"].includes(savedMode)) {
      this.mode = savedMode;
    }

    this.bindNavigation();
    this.bindModePanel();
    this.bindComposer();
    this.bindChat();
    this.bindMobileMenu();
    this.bindNewChat();
    this.bindMessageActions();
    this.bindShortcuts();
    this.bindScrollButton();
    this.bindSettings();
    document.getElementById("chatSearch")?.addEventListener("input", () => this.filterChats());

    if (window.Memory) {
      this.messages = Memory.getMessages() || [];
    }

    this.renderMessages();
    this.renderChatList();

    document.documentElement.dataset.dsMode = this.mode;

    // liga as transições só depois da primeira tela montada
    requestAnimationFrame(() => document.body.classList.add("ds-ready"));
  },

  // ==========================================
  // NAVEGAÇÃO
  // ==========================================

  bindNavigation() {
    document.querySelectorAll(".nav-item[data-page]").forEach(button => {
      button.addEventListener("click", () => {
        this.navigate(button.dataset.page);
      });
    });
  },

  navigate(page) {
    document.querySelectorAll(".page").forEach(el =>
      el.classList.remove("active")
    );

    document.querySelectorAll(".nav-item").forEach(el =>
      el.classList.remove("active")
    );

    const target = document.getElementById(`page-${page}`);
    const nav = document.querySelector(`[data-page="${page}"]`);

    if (!target) return;

    target.classList.add("active");
    nav?.classList.add("active");

    const names = {
      chat: "AI Chat",
      prompt: "Prompt Generator",
      projects: "Projetos",
      history: "Histórico",
      learning: "Aprendizado",
      experts: "Especialistas",
      diagnostics: "Diagnósticos",
      settings: "Configurações"
    };

    const pageName = document.getElementById("pageName");

    if (pageName) {
      pageName.textContent = names[page] || page;
    }

    this.currentPage = page;

    this.closeMenu();
  },

  // ==========================================
  // SELETOR EXPANSÍVEL DE MODOS
  // ==========================================

  bindModePanel() {
    const toggle = document.getElementById("modeToggle");
    const panel = document.getElementById("modePanel");
    const close = document.getElementById("closeModePanel");
    const selectedName = document.getElementById("selectedModeName");

    if (!toggle || !panel) {
      console.warn("Seletor de modos não encontrado.");
      return;
    }

    const names = {
      quick: "Rápido",
      expert: "Expert",
      deep: "Deep Thinking"
    };

    const openPanel = () => {
      panel.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      toggle.classList.add("is-open");
    };

    const closePanel = () => {
      panel.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      toggle.classList.remove("is-open");
    };

    // esforço: um nível guardado para cada modo
    const levels = ["Extra baixo", "Baixo", "Médio", "Alto", "Max"];
    const hints = {
      quick: ["Resposta curta, sem raciocínio", "Sem raciocínio", "Com raciocínio", "Cria e revisa", "Analisa, cria e revisa"],
      expert: ["Cria sem raciocínio", "Cria com raciocínio", "Cria e audita", "Analisa, cria e faz auditoria completa", "Analisa, planeja, cria e faz auditoria completa"],
      deep: ["Só cria", "Planeja e cria", "Investiga, planeja, cria e audita", "Com auditoria completa", "Com 2 auditorias"]
    };
    const effortButtons = [...document.querySelectorAll("[data-effort]")];

    const showEffort = () => {
      const level = window.Memory?.getSettings?.()?.effort?.[this.mode] || 3;

      effortButtons.forEach(button => {
        button.setAttribute("aria-pressed", String(Number(button.dataset.effort) === level));
      });
      document.getElementById("effortName").textContent = levels[level - 1];
      document.getElementById("effortHint").textContent = hints[this.mode][level - 1];
    };

    effortButtons.forEach(button => {
      button.addEventListener("click", () => {
        const effort = { ...window.Memory?.getSettings?.()?.effort, [this.mode]: Number(button.dataset.effort) };
        window.Memory?.saveSettings?.({ effort });
        showEffort();
      });
    });

    showEffort();

    toggle.addEventListener("click", () => {
      if (panel.hidden) {
        openPanel();
      } else {
        closePanel();
      }
    });

    close?.addEventListener("click", closePanel);

    document.querySelectorAll(".mode").forEach(button => {
      button.addEventListener("click", () => {
        const mode = button.dataset.mode;

        if (!names[mode]) return;

        this.mode = mode;
        window.Memory?.saveSettings?.({ mode });

        document.querySelectorAll(".mode").forEach(item => {
          item.classList.toggle("active", item === button);
        });

        if (selectedName) {
          selectedName.textContent = names[mode];
        }

        document.documentElement.dataset.dsMode = mode;
        showEffort();
      });
    });

    document.addEventListener("click", event => {
      if (
        !panel.hidden &&
        !event.target.closest("#composer")
      ) {
        closePanel();
      }
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !panel.hidden) {
        closePanel();
      }
    });

    // Sincroniza o modo inicial com a interface.

    const initialButton = document.querySelector(
      `.mode[data-mode="${this.mode}"]`
    );

    if (initialButton) {
      document.querySelectorAll(".mode").forEach(item => {
        item.classList.toggle("active", item === initialButton);
      });
    }

    if (selectedName) {
      selectedName.textContent = names[this.mode] || "Rápido";
    }

    closePanel();
  },

  // ==========================================
  // CHAT
  // ==========================================

  bindChat() {
    const input = document.getElementById("userInput");
    const send = document.getElementById("sendButton");

    if (!input || !send) return;

    send.addEventListener("click", () => this.sendMessage());

    // No celular o Enter quebra linha (o envio é pelo botão).
    // No computador o Enter envia e Shift+Enter quebra linha.
    const touch = window.matchMedia("(pointer: coarse)");

    input.addEventListener("keydown", event => {
      if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
      if (touch.matches) return;

      event.preventDefault();
      this.sendMessage();
    });
  },

  // caixa de texto que cresce sozinha
  bindComposer() {
    const input = document.getElementById("userInput");

    if (!input) return;

    input.addEventListener("input", () => this.updateComposer());
    window.addEventListener("resize", () => this.updateComposer());
    this.updateComposer();
  },

  updateComposer() {
    const input = document.getElementById("userInput");
    const send = document.getElementById("sendButton");

    if (!input) return;

    input.style.height = "auto";

    if (input.scrollHeight) {
      input.style.height = `${input.scrollHeight}px`;
    }

    if (send) {
      send.disabled = this.sending || !input.value.trim();
    }
  },

  // atalhos da tela inicial e das páginas
  bindShortcuts() {
    document.addEventListener("click", event => {
      const starter = event.target.closest("[data-starter]");

      if (starter) {
        this.prefill(starter.dataset.starter);
        return;
      }

      const go = event.target.closest("[data-go]");

      if (go) this.navigate(go.dataset.go);
    });
  },

  prefill(starter) {
    const input = document.getElementById("userInput");

    if (!input) return;

    this.navigate("chat");

    // troca o atalho anterior, mas não apaga o que foi digitado
    let typed = input.value;

    if (this.lastStarter && typed.startsWith(this.lastStarter)) {
      typed = typed.slice(this.lastStarter.length);
    }

    input.value = starter + typed.trimStart();
    this.lastStarter = starter;
    this.updateComposer();
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  },

  // botão "ir para o fim"
  bindScrollButton() {
    const container = document.getElementById("chatMessages");
    const button = document.getElementById("jumpBottom");

    if (!container || !button) return;

    const update = () => {
      const distance =
        container.scrollHeight - container.scrollTop - container.clientHeight;

      button.hidden = !(this.messages.length && distance > 160);
    };

    container.addEventListener("scroll", update, { passive: true });
    new ResizeObserver(update).observe(container);
    new MutationObserver(update).observe(container, { childList: true });

    button.addEventListener("click", () => {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    });
  },

  // ==========================================
  // AÇÕES DAS MENSAGENS
  // ==========================================

  bindMessageActions() {
    const container = document.getElementById("chatMessages");

    if (!container) return;

    container.addEventListener("click", async event => {
      const button = event.target.closest("[data-action]");

      if (!button) return;

      const action = button.dataset.action;

      if (action === "adjust") {
        this.quickAdjust(button.dataset.request);
      }

      if (action === "expand") {
        const open = button.closest(".ds-prompt-card").classList.toggle("open");
        button.textContent = open ? "Ver menos" : "Ver tudo";
      }

      if (action === "retry") {
        this.retryLast();
      }

      if (action === "copy-message") {
        const index = Number(button.dataset.index);
        const message = this.messages[index];

        if (message) {
          await this.copyText(message.content, button);
        }
      }

      if (action === "copy-prompt") {
        const index = Number(button.dataset.index);
        const message = this.messages[index];

        if (!message) return;

        const prompt = message.prompt ||
          this.extractFinalPrompt(message.content);

        if (!prompt) {
          (button.querySelector("span") || button).textContent = "Prompt indisponível";
          return;
        }

        await this.copyText(prompt, button);
      }

      if (action === "copy-code") {
        const code = button
          .closest(".ds-code-block")
          ?.querySelector("pre code")?.textContent;

        if (code !== undefined) {
          await this.copyText(code, button);
        }
      }
    });
  },

  isError(message) {
    return message?.role === "assistant" &&
      message.content.startsWith("Não foi possível concluir a solicitação:");
  },

  // tira a tentativa que falhou e envia a mesma mensagem de novo
  retryLast() {
    if (this.sending) return;

    const count = this.messages.length;
    const failed = this.messages[count - 1];
    const question = this.messages[count - 2];
    const input = document.getElementById("userInput");

    if (!input || !this.isError(failed) || question?.role !== "user") return;

    const draft = input.value;

    this.messages.splice(count - 2, 2);
    input.value = question.content;
    this.sendMessage();

    input.value = draft;
    this.updateComposer();
  },

  // ==========================================
  // COPIAR TEXTO
  // ==========================================

  async copyText(text, button) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");

        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";

        document.body.appendChild(textarea);
        textarea.select();

        const copied = document.execCommand("copy");

        textarea.remove();

        if (!copied) {
          throw new Error("Cópia não disponível.");
        }
      }

      this.flashButton(button, "Copiado", "copied");
      this.toast("Copiado!");

    } catch (error) {
      console.error("Erro ao copiar:", error);
      this.flashButton(button, "Erro ao copiar", "failed");
    }
  },

  flashButton(button, text, state) {
    if (!button) return;

    const label = button.querySelector("span") || button;
    const icon = button.querySelector("use");

    if (button.dataset.label === undefined) {
      button.dataset.label = label.textContent.trim();
    }

    label.textContent = text;
    button.dataset.state = state;

    if (state === "copied") icon?.setAttribute("href", "#i-check");

    clearTimeout(button.flashTimer);

    button.flashTimer = setTimeout(() => {
      label.textContent = button.dataset.label;
      delete button.dataset.state;
      icon?.setAttribute("href", "#i-copy");
    }, 1600);
  },

  // ==========================================
  // EXTRAIR PROMPT DE MENSAGENS ANTIGAS
  // ==========================================

  extractFinalPrompt(content) {
    const text = String(content || "");

    const match = text.match(
      /(?:#{1,6}\s*)?PROMPT\s+(?:FINAL|APRIMORADO)\s*:?\s*\n([\s\S]*?)(?=\n#{1,6}\s|(?:\n[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]{2,}:)|$)/i
    );

    return match?.[1]?.trim() || "";
  },

  // ==========================================
  // SEGURANÇA HTML
  // ==========================================

  escapeHTML(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  },

  // ==========================================
  // FORMATAÇÃO INLINE
  // ==========================================

  renderInline(text) {
    let value = this.escapeHTML(text);

    value = value.replace(
      /`([^`]+)`/g,
      "<code>$1</code>"
    );

    value = value.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      (match, label, url) => {
        return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
      }
    );

    value = value.replace(
      /\*\*(.+?)\*\*/g,
      "<strong>$1</strong>"
    );

    value = value.replace(
      /__(.+?)__/g,
      "<strong>$1</strong>"
    );

    value = value.replace(
      /(?<!\*)\*([^*\n]+)\*(?!\*)/g,
      "<em>$1</em>"
    );

    value = value.replace(
      /(?<!_)_([^_\n]+)_(?!_)/g,
      "<em>$1</em>"
    );

    return value;
  },

  // ==========================================
  // RENDERIZAR MARKDOWN
  // ==========================================

  renderMarkdown(markdown) {
    const lines = String(markdown || "")
      .replace(/\r\n/g, "\n")
      .split("\n");

    let html = "";
    let paragraph = [];
    let listType = null;
    let codeMode = false;
    let codeLanguage = "";
    let codeLines = [];
    let quoteLines = [];

    const flushParagraph = () => {
      if (!paragraph.length) return;

      html += `<p>${paragraph.map(line =>
        this.renderInline(line)
      ).join("<br>")}</p>`;

      paragraph = [];
    };

    const flushList = () => {
      if (!listType) return;

      html += `</${listType}>`;
      listType = null;
    };

    const flushQuote = () => {
      if (!quoteLines.length) return;

      html += `<blockquote>${quoteLines.map(line =>
        this.renderInline(line)
      ).join("<br>")}</blockquote>`;

      quoteLines = [];
    };

    const flushCode = () => {
      const code = codeLines.join("\n");
      const safeCode = this.escapeHTML(code);
      const language = this.escapeHTML(codeLanguage || "Código");

      html += `
        <div class="ds-code-block">
          <div class="ds-code-header">
            <span>${language}</span>
            <button type="button" data-action="copy-code">
              ${this.icon("copy")}<span>Copiar código</span>
            </button>
          </div>
          <pre><code>${safeCode}</code></pre>
        </div>
      `;

      codeLines = [];
      codeLanguage = "";
    };

    for (const line of lines) {
      const fence = line.match(/^```([\w+-]*)\s*$/);

      if (fence) {
        flushParagraph();
        flushList();
        flushQuote();

        if (!codeMode) {
          codeMode = true;
          codeLanguage = fence[1] || "Código";
        } else {
          codeMode = false;
          flushCode();
        }

        continue;
      }

      if (codeMode) {
        codeLines.push(line);
        continue;
      }

      if (!line.trim()) {
        flushParagraph();
        flushList();
        flushQuote();
        continue;
      }

      if (/^\s*([-*_]\s*){3,}$/.test(line)) {
        flushParagraph();
        flushList();
        flushQuote();
        html += "<hr>";
        continue;
      }

      const heading = line.match(/^(#{1,6})\s+(.+)$/);

      if (heading) {
        flushParagraph();
        flushList();
        flushQuote();

        const level = heading[1].length;

        html += `<h${level}>${this.renderInline(
          heading[2]
        )}</h${level}>`;

        continue;
      }

      if (/^\s*>\s?/.test(line)) {
        flushParagraph();
        flushList();
        quoteLines.push(line.replace(/^\s*>\s?/, ""));
        continue;
      }

      flushQuote();

      const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
      const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);

      if (unordered || ordered) {
        flushParagraph();

        const type = unordered ? "ul" : "ol";

        if (listType !== type) {
          flushList();
          listType = type;
          html += `<${type}>`;
        }

        const item = unordered ? unordered[1] : ordered[1];

        html += `<li>${this.renderInline(item)}</li>`;
        continue;
      }

      flushList();
      paragraph.push(line);
    }

    flushParagraph();
    flushList();
    flushQuote();

    if (codeMode) {
      flushCode();
    }

    return html;
  },

  // ==========================================
  // ENVIAR MENSAGEM
  // ==========================================

  async sendMessage() {
    if (this.sending) return;

    const input = document.getElementById("userInput");

    if (!input) return;

    const text = input.value.trim();

    if (!text) return;

    if (
      !window.DSAI ||
      typeof DSAI.sendMessage !== "function"
    ) {
      this.addMessage(
        "assistant",
        "Módulo de inteligência ainda não conectado."
      );

      return;
    }

    this.sending = true;

    const sendButton = document.getElementById("sendButton");

    if (sendButton) {
      sendButton.disabled = true;
      sendButton.setAttribute("aria-busy", "true");
    }

    input.value = "";
    this.lastStarter = "";
    this.updateComposer();

    this.addMessage("user", text);

    const loadingId = this.addLoading();

    try {
      const response = await DSAI.sendMessage({
        message: text,
        mode: this.mode,

        history: this.messages
          .filter(item => item.role !== "system" && !this.isError(item))
          .slice(-20)
          .map(item => ({
            role: item.role,
            // a IA precisa rever o prompt que criou
            content: item.prompt
              ? `PROMPT FINAL:\n${item.prompt}\n\nMELHORIAS:\n${item.content}`
              : item.content
          })),

        onProgress: event => {
          this.handleMascotProgress(loadingId, event);
        }
      });

      this.removeLoading(loadingId);

      const reply = response?.reply || "";
      const prompt = response?.prompt || "";

      if (!reply && !prompt) {
        throw new Error(
          "A IA não retornou uma resposta válida."
        );
      }

      this.addMessage(
        "assistant",
        reply || "Prompt preparado.",
        prompt
      );

    } catch (error) {
      this.removeLoading(loadingId);

      console.error("DS Prompt AI:", error);

      this.addMessage(
        "assistant",
        `Não foi possível concluir a solicitação: ${
          error.message || "Erro desconhecido."
        }`
      );

    } finally {
      this.sending = false;

      sendButton?.setAttribute("aria-busy", "false");
      this.updateComposer();

      // no celular, não reabre o teclado em cima da resposta
      if (!window.matchMedia("(pointer: coarse)").matches) {
        input.focus();
      }
    }
  },

  // ==========================================
  // ADICIONAR MENSAGEM
  // ==========================================

  addMessage(role, content, prompt = "") {
    this.messages.push({
      role,
      content: String(content || ""),
      prompt: role === "assistant" ? String(prompt || "") : "",
      timestamp: Date.now()
    });

    if (window.Memory) {
      Memory.saveMessages(this.messages);
    }

    this.renderMessages();
    this.renderChatList();
  },

  // ==========================================
  // CONFIGURAÇÃO DO MASCOTE
  // ==========================================

  getMascotConfig() {
    const configs = {
      quick: {
        className: "ds-mascot--quick",
        name: "Modo Rápido",
        status: "Preparando uma resposta direta...",
        description: "Agilidade, clareza e objetividade."
      },

      expert: {
        className: "ds-mascot--expert",
        name: "Modo Expert",
        status: "Preparando uma análise profissional...",
        description: "Precisão, estrutura e consistência."
      },

      deep: {
        className: "ds-mascot--deep",
        name: "Modo Deep Thinking",
        status: "Aguardando a resposta da análise...",
        description: "Abordagem estratégica e contextual."
      }
    };

    return configs[this.mode] || configs.quick;
  },

  // ==========================================
  // FASES DO MASCOTE
  // ==========================================

  setMascotStage(element, stage, customStatus = "") {
    const stages = {
      pensativo: {
        image: "03_thinking.png",
        status: "Pensando na solicitação..."
      },

      analisando: {
        image: "14_work_panels.png",
        status: "Analisando os requisitos..."
      },

      reformulando: {
        image: "07_hologram_panels.png",
        status: "Reformulando o prompt..."
      },

      criando: {
        image: "01_laptop.png",
        status: "Construindo o resultado..."
      },

      celebrando: {
        image: "09_celebrating.png",
        status: "Etapa concluída!"
      }
    };

    const selected = stages[stage];

    if (!element || !selected) return;

    const image = element.querySelector(".ds-mascot-art");
    const status = element.querySelector(".ds-mascot-status");

    if (image) {
      image.classList.remove("ds-mascot-art--swap");
      void image.offsetWidth;
      image.src = `assets/mascote/${selected.image}`;
      image.alt = `DS-Mascote: ${stage}`;
      image.classList.add("ds-mascot-art--swap");
    }

    if (status) {
      status.textContent = customStatus || selected.status;
    }
  },

  // ==========================================
  // PROGRESSO DO MASCOTE
  // ==========================================

  handleMascotProgress(loadingId, event) {
    const loading = document.getElementById(loadingId);

    if (!loading || !event) return;

    const stageMap = {
      quick: {
        analyzing: "analisando",
        creating: "criando",
        revising: "reformulando"
      },

      expert: {
        analyzing: "analisando",
        creating: "criando",
        revising: "reformulando"
      },

      deep: {
        investigating: "analisando",
        planning: "pensativo",
        creating: "criando",
        revising: "reformulando"
      }
    };

    if (event.type === "start") {
      this.setMascotStage(
        loading,
        "pensativo",
        "Preparando o processamento..."
      );

      return;
    }

    if (event.type !== "progress") return;

    const mode = event.mode || this.mode;
    const stage = stageMap[mode]?.[event.stage];

    if (!stage) return;

    this.setMascotStage(
      loading,
      stage,
      event.message || ""
    );
  },

  // ==========================================
  // INDICADOR DE CARREGAMENTO
  // ==========================================

  addLoading() {
    const container = document.getElementById("chatMessages");

    if (!container) return null;

    const id = `loading-${Date.now()}`;
    const config = this.getMascotConfig();

    const element = document.createElement("div");
    element.id = id;
    element.className = "ds-loading";
    element.innerHTML = `
      <div class="ds-mascot ${config.className}" role="status">
        <img class="ds-mascot-art" src="assets/mascote/03_thinking.png" alt="DS-Mascote pensando">
        <div class="ds-mascot-info">
          <div class="ds-mascot-name">${config.name}</div>
          <div class="ds-mascot-status">${config.status}</div>
          <div class="ds-progress" aria-hidden="true"></div>
        </div>
        <span class="ds-mascot-time" aria-hidden="true">0:00</span>
      </div>
    `;

    container.appendChild(element);
    container.scrollTop = container.scrollHeight;

    // mostra há quanto tempo está trabalhando (útil no Deep Thinking)
    const started = Date.now();
    const clock = element.querySelector(".ds-mascot-time");

    const timer = setInterval(() => {
      if (!element.isConnected) {
        clearInterval(timer);
        return;
      }

      const seconds = Math.floor((Date.now() - started) / 1000);

      clock.textContent =
        `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    }, 1000);

    return id;
  },

  removeLoading(id) {
    if (id) {
      document.getElementById(id)?.remove();
    }
  },

  // ==========================================
  // RENDERIZAR MENSAGENS
  // ==========================================

  icon(name) {
    return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  },

  greeting() {
    const hour = new Date().getHours();
    return hour >= 5 && hour < 12 ? "Bom dia" : hour >= 12 && hour < 18 ? "Boa tarde" : "Boa noite";
  },

  // busca nas conversas salvas, sem ligar para acentos
  filterChats() {
    const plain = text => String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const term = plain(document.getElementById("chatSearch")?.value || "").trim();
    const list = document.getElementById("chatList");

    if (!list) return;

    const texts = new Map(Memory.getChats().map(chat => [
      chat.id,
      plain([chat.title, ...chat.messages.map(item => `${item.content} ${item.prompt || ""}`)].join(" "))
    ]));
    let found = 0;

    list.querySelectorAll(".chat-row").forEach(row => {
      row.hidden = Boolean(term) && !texts.get(row.dataset.id)?.includes(term);
      if (!row.hidden) found += 1;
    });

    // esconde o título de um grupo que ficou vazio
    list.querySelectorAll(".chat-group").forEach(title => {
      let next = title.nextElementSibling;
      while (next?.classList.contains("chat-row") && next.hidden) next = next.nextElementSibling;
      title.hidden = !next?.classList.contains("chat-row");
    });

    document.getElementById("chatEmpty").hidden = !term || found > 0;
  },

  renderEmptyState() {
    const shortcuts = [
      { art: "criando", label: "Melhorar um prompt", text: "Melhore este prompt: " },
      { art: "analisando", label: "Prompt de imagem", text: "Crie um prompt para gerar uma imagem de " },
      { art: "pensativo", label: "Prompt de vídeo", text: "Crie um prompt para gerar um vídeo sobre " }
    ];

    return `
      <div class="empty-state">
        <div class="empty-intro">
          <span class="greeting">${this.greeting()}</span>
          <h1>O que vamos criar hoje?</h1>
          <p>Escreva sua ideia ou toque em um atalho.</p>
        </div>

        <div class="starters">
          <button type="button" class="starter starter--main"
            data-starter="Crie um prompt profissional para ">
            <img src="assets/mascote/reformulando.png" alt="">
            <span>
              <strong>Criar um prompt profissional</strong>
              <small>Você conta a ideia, o DS organiza.</small>
            </span>
          </button>

          ${shortcuts.map(item => `
            <button type="button" class="starter" data-starter="${item.text}">
              <img src="assets/mascote/${item.art}.png" alt="">
              <span>${item.label}</span>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  },

  createPromptCard(prompt, index) {
    const card = document.createElement("section");
    card.className = "ds-prompt-card";
    card.innerHTML = `
      <div class="ds-prompt-header">
        <span class="ds-prompt-title">Prompt final</span>
        <span class="ds-prompt-count"></span>
      </div>
      <div class="ds-prompt-content" tabindex="0" aria-label="Prompt final selecionável"></div>
      <button type="button" class="ds-prompt-more" data-action="expand">Ver tudo</button>
      <button type="button" class="ds-prompt-copy" data-action="copy-prompt" data-index="${index}">
        ${this.icon("copy")}<span>Copiar prompt</span>
      </button>
    `;

    card.querySelector(".ds-prompt-content").textContent = prompt;

    // prompt curto aparece inteiro
    if (prompt.length <= 260 && prompt.split("\n").length <= 6) {
      card.classList.add("open");
      card.querySelector(".ds-prompt-more").hidden = true;
    }
    card.querySelector(".ds-prompt-count").textContent =
      `${prompt.length.toLocaleString("pt-BR")} caracteres`;

    return card;
  },

  renderMessages() {
    const container = document.getElementById("chatMessages");

    if (!container) return;

    if (!this.messages.length) {
      container.innerHTML = this.renderEmptyState();
      container.scrollTop = 0;
      return;
    }

    container.innerHTML = "";

    this.messages.forEach((message, index) => {
      if (!["user", "assistant"].includes(message.role)) return;

      const element = document.createElement("article");
      element.className = `ds-message ${message.role}`;

      const content = document.createElement("div");
      content.className = "ds-message-body";

      if (message.role === "user") {
        element.setAttribute("aria-label", "Você");
        content.textContent = message.content;
        element.appendChild(content);
        container.appendChild(element);
        return;
      }

      const failed = this.isError(message);

      if (failed) element.classList.add("is-error");

      element.innerHTML = `
        <div class="ds-message-header">
          <div class="ds-message-avatar${failed ? " is-sad" : ""}" aria-hidden="true"></div>
          <span class="ds-message-author">DS Prompt AI</span>
        </div>
      `;

      content.innerHTML = this.renderReply(message);
      element.appendChild(content);

      // PROMPT FINAL SEPARADO
      if (message.prompt) {
        element.appendChild(this.createPromptCard(message.prompt, index));
      }

      const canRetry = failed &&
        index === this.messages.length - 1 &&
        this.messages[index - 1]?.role === "user";

      const actions = document.createElement("div");
      actions.className = "ds-message-actions";
      actions.innerHTML = `
        ${canRetry ? `
          <button type="button" class="ds-action" data-action="retry">
            ${this.icon("retry")}<span>Tentar de novo</span>
          </button>` : ""}
        <button type="button" class="ds-action" data-action="copy-message" data-index="${index}">
          ${this.icon("copy")}<span>Copiar resposta</span>
        </button>
      `;

      element.appendChild(actions);

      if (message.prompt && index === this.messages.length - 1) {
        const adjust = document.createElement("div");
        adjust.className = "ds-adjust";
        adjust.innerHTML = `
          <button type="button" class="ds-action" data-action="adjust" data-request="Deixe o prompt mais curto.">Mais curto</button>
          <button type="button" class="ds-action" data-action="adjust" data-request="Deixe o prompt mais detalhado.">Mais detalhado</button>
          <button type="button" class="ds-action" data-action="adjust" data-request="Reescreva o prompt em inglês.">Em inglês</button>
        `;
        element.insertBefore(adjust, actions);
      }

      container.appendChild(element);
    });

    const last = container.lastElementChild;

    if (last?.classList.contains("assistant")) {
      // mostra o começo da resposta, não o fim
      container.scrollTop = last.offsetTop - 12;
    } else {
      container.scrollTop = container.scrollHeight;
    }
  },

  // ==========================================
  // NOVA CONVERSA
  // ==========================================

  bindNewChat() {
    ["newChat", "topNewChat"].forEach(id => {
      document.getElementById(id)?.addEventListener("click", () => {
        this.requestNewChat();
      });
    });
  },

  // a conversa atual fica guardada; abre uma em branco
  requestNewChat() {
    if (this.sending) return;

    this.closeMenu();
    window.Memory?.setActive("");
    this.messages = [];
    this.renderMessages();
    this.renderChatList();
    this.navigate("chat");
  },

  openChat(id) {
    if (this.sending) return;

    Memory.setActive(id);
    this.messages = Memory.getMessages();
    this.renderMessages();
    this.renderChatList();
    this.navigate("chat");
  },

  deleteChat(id) {
    if (this.sending) return;

    const remove = () => {
      const current = id === Memory.getActiveId();
      Memory.deleteChat(id);

      if (current) {
        this.messages = [];
        this.renderMessages();
      }

      this.renderChatList();
    };

    const dialog = document.getElementById("confirmDialog");

    if (!dialog?.showModal) {
      if (window.confirm("Apagar esta conversa?")) remove();
      return;
    }

    dialog.returnValue = "";
    dialog.addEventListener("close", () => {
      if (dialog.returnValue === "ok") remove();
    }, { once: true });
    dialog.showModal();
  },

  applySettings() {
    const settings = window.Memory?.getSettings?.() || {};
    const root = document.documentElement;

    const light = settings.theme === "branco";

    root.classList.toggle("light", light);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#ffffff" : "#090711");
    document.querySelectorAll("[data-theme]").forEach(button => {
      button.setAttribute("aria-pressed", String((button.dataset.theme === "branco") === light));
    });
    root.classList.toggle("big-text", settings.bigText === true);
    window.dispatchEvent(new Event("ds-settings"));
  },

  bindSettings() {
    const dialog = document.getElementById("settingsDialog");

    this.applySettings();

    if (!dialog?.showModal) return;

    const options = [["setBigText", "bigText", false]];

    document.querySelectorAll("[data-theme]").forEach(button => {
      button.addEventListener("click", () => {
        window.Memory?.saveSettings?.({ theme: button.dataset.theme });

        if (document.startViewTransition) {
          document.startViewTransition(() => this.applySettings());
        } else {
          this.applySettings();
        }
      });
    });

    options.forEach(([id, key]) => {
      document.getElementById(id).addEventListener("change", event => {
        window.Memory?.saveSettings?.({ [key]: event.target.checked });
        this.applySettings();
      });
    });

    document.getElementById("openSettings").addEventListener("click", () => {
      const settings = window.Memory?.getSettings?.() || {};

      options.forEach(([id, key, initial]) => {
        document.getElementById(id).checked = settings[key] ?? initial;
      });

      dialog.showModal();
    });

    document.getElementById("settingsLogout").addEventListener("click", () => {
      window.DSAI?.logout?.();
      dialog.close();
      this.toast("Você saiu. A senha será pedida de novo.");
    });

    document.getElementById("settingsClear").addEventListener("click", () => {
      dialog.close();
      this.clearChats();
    });
  },

  clearChats() {
    const dialog = document.getElementById("confirmDialog");

    if (this.sending || !dialog?.showModal) return;

    const title = document.getElementById("confirmTitle");
    const text = dialog.querySelector("p");
    const original = [title.textContent, text.textContent];

    title.textContent = "Apagar todas as conversas?";
    text.textContent = "Todas serão removidas deste aparelho. Não dá para desfazer.";
    dialog.returnValue = "";
    dialog.addEventListener("close", () => {
      [title.textContent, text.textContent] = original;

      if (dialog.returnValue !== "ok") return;

      Memory.getChats().forEach(chat => Memory.deleteChat(chat.id));
      this.messages = [];
      this.renderMessages();
      this.renderChatList();
      this.toast("Conversas apagadas");
    }, { once: true });
    dialog.showModal();
  },

  renameChat(chat) {
    const dialog = document.getElementById("renameDialog");
    const input = document.getElementById("renameInput");

    if (!dialog?.showModal) return;

    input.value = chat.title;
    dialog.returnValue = "";
    document.getElementById("renameCancel").onclick = () => dialog.close();
    dialog.addEventListener("close", () => {
      if (dialog.returnValue !== "ok") return;
      Memory.renameChat(chat.id, input.value);
      this.renderChatList();
    }, { once: true });
    dialog.showModal();
    input.select();
  },

  // aviso rápido no topo
  toast(text) {
    const box = document.getElementById("toast");

    if (!box) return;

    box.textContent = text;
    box.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => box.classList.remove("show"), 1800);
  },

  // melhorias, análise e nota ficam recolhidas
  renderReply(message) {
    const text = message.content;
    const found = message.prompt &&
      /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*)?(?:MELHORIAS|ANÁLISE|VALIDAÇÃO|AVALIAÇÃO)\b/m.exec(text);

    if (!found) return this.renderMarkdown(text);

    const before = text.slice(0, found.index).trim();

    return (before ? this.renderMarkdown(before) : "") +
      `<details class="ds-details"><summary>Análise e melhorias</summary>` +
      `${this.renderMarkdown(text.slice(found.index))}</details>`;
  },

  // pede um ajuste no último prompt sem apagar o que está digitado
  quickAdjust(request) {
    const input = document.getElementById("userInput");

    if (this.sending || !input) return;

    const draft = input.value;
    input.value = request;
    this.sendMessage();
    input.value = draft;
    this.updateComposer();
  },

  renderChatList() {
    const list = document.getElementById("chatList");

    if (!list || !window.Memory) return;

    const chats = Memory.getChats();

    list.innerHTML = chats.length ? "" : '<p class="chat-empty">Nenhuma conversa salva ainda.</p>';

    const today = new Date().setHours(0, 0, 0, 0);
    const yesterday = new Date(today - 1).setHours(0, 0, 0, 0);
    let group = "";

    [...chats].sort((a, b) => b.updated - a.updated).forEach(chat => {
      const when = chat.updated >= today ? "Hoje"
        : chat.updated >= yesterday ? "Ontem" : "Antigas";

      if (when !== group) {
        group = when;
        const title = document.createElement("h3");
        title.className = "chat-group";
        title.textContent = when;
        list.appendChild(title);
      }

      const row = document.createElement("div");
      row.className = "chat-row";
      row.dataset.id = chat.id;
      row.classList.toggle("active", chat.id === Memory.getActiveId());
      row.innerHTML = `
        <button type="button" class="chat-open"><strong></strong><small></small></button>
        <button type="button" class="icon-button chat-rename" aria-label="Renomear conversa">${this.icon("compose")}</button>
        <button type="button" class="icon-button chat-delete" aria-label="Apagar conversa">${this.icon("close")}</button>
      `;
      row.querySelector("strong").textContent = chat.title;
      row.querySelector("small").textContent = new Date(chat.updated)
        .toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
      row.querySelector(".chat-open").addEventListener("click", () => this.openChat(chat.id));
      row.querySelector(".chat-rename").addEventListener("click", () => this.renameChat(chat));
      row.querySelector(".chat-delete").addEventListener("click", () => this.deleteChat(chat.id));
      list.appendChild(row);
    });

    this.filterChats();
  },

  // ==========================================
  // MENU MOBILE
  // ==========================================

  bindMobileMenu() {
    document.getElementById("menuToggle")?.addEventListener("click", () => {
      const open = document.getElementById("sidebar")?.classList.contains("open");
      this.setMenu(!open);
    });

    document.getElementById("sidebarClose")
      ?.addEventListener("click", () => this.closeMenu());

    document.getElementById("backdrop")
      ?.addEventListener("click", () => this.closeMenu());

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") this.closeMenu();
    });
  },

  setMenu(open) {
    document.getElementById("sidebar")?.classList.toggle("open", open);
    document.getElementById("menuToggle")
      ?.setAttribute("aria-expanded", String(open));
  },

  closeMenu() {
    this.setMenu(false);
  }
};

// ==========================================
// INICIALIZAÇÃO DA APLICAÇÃO
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
  App.init();
});
