
const DSAI = {
  API_URL: "https://ds-ai-api.paulodaniel07oficial.workers.dev",

  TOKEN_KEY: "ds_prompt_session",

  MODE_CONFIG: {
    quick: {
      name: "Rápido",
      timeoutMs: 300000
    },

    expert: {
      name: "Expert",
      timeoutMs: 0
    },

    deep: {
      name: "Deep Thinking",
      timeoutMs: 0
    }
  },

  getToken() {
    return sessionStorage.getItem(this.TOKEN_KEY);
  },

  saveToken(token) {
    sessionStorage.setItem(this.TOKEN_KEY, token);
  },

  clearToken() {
    sessionStorage.removeItem(this.TOKEN_KEY);
  },

  async login(password) {
    const response = await fetch(`${this.API_URL}/api/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ password })
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.details ||
        result.error ||
        result.message ||
        "Não foi possível entrar."
      );
    }

    if (!result.token) {
      throw new Error("O servidor não retornou um token válido.");
    }

    this.saveToken(result.token);

    return result;
  },

  // janela de senha com os caracteres escondidos
  askPassword() {
    const dialog = document.getElementById("passwordDialog");

    if (!dialog?.showModal) {
      return Promise.resolve(window.prompt(
        "Digite sua senha privada para acessar o DS Prompt AI:"
      ));
    }

    const input = document.getElementById("passwordInput");

    document.getElementById("passwordCancel").onclick = () => dialog.close();
    input.value = "";
    dialog.returnValue = "";
    dialog.showModal();

    return new Promise(resolve => {
      dialog.addEventListener("close", () => {
        const password = dialog.returnValue === "ok" ? input.value : null;
        input.value = "";
        resolve(password);
      }, { once: true });
    });
  },

  async ensureSession() {
    if (this.getToken()) {
      return true;
    }

    const password = await this.askPassword();

    if (!password) {
      throw new Error("Acesso cancelado.");
    }

    await this.login(password);

    return true;
  },

  async request(endpoint, data = {}, method = "POST") {
    await this.ensureSession();

    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, 120000);

    try {
      const response = await fetch(`${this.API_URL}${endpoint}`, {
        method,

        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.getToken()}`
        },

        ...(method !== "GET"
          ? { body: JSON.stringify(data) }
          : {}),

        signal: controller.signal
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        this.clearToken();
      }

      if (!response.ok) {
        throw new Error(
          result.details ||
          result.error ||
          result.message ||
          `Erro HTTP ${response.status}`
        );
      }

      return result;

    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error("A solicitação demorou demais e foi interrompida.");
      }

      throw error;

    } finally {
      clearTimeout(timeout);
    }
  },

  async sendMessage({
    message,
    mode = "quick",
    history = [],
    onProgress = () => {}
  }) {
    if (!message || !message.trim()) {
      throw new Error("Digite uma mensagem antes de continuar.");
    }

    await this.ensureSession();

    const normalizedMode = this.MODE_CONFIG[mode]
      ? mode
      : "quick";

    const modeConfig = this.MODE_CONFIG[normalizedMode];

    const cleanHistory = Array.isArray(history)
      ? history.slice()
      : [];

    // Evita enviar a mensagem atual duas vezes.
    if (cleanHistory.length) {
      const lastMessage = cleanHistory[cleanHistory.length - 1];

      if (
        lastMessage &&
        lastMessage.role === "user" &&
        lastMessage.content === message
      ) {
        cleanHistory.pop();
      }
    }

    const controller = new AbortController();

    // Zero significa que o frontend não impõe timeout.
    const timeout = modeConfig.timeoutMs > 0
      ? setTimeout(() => {
          controller.abort();
        }, modeConfig.timeoutMs)
      : null;

    let reader = null;

    try {
      const response = await fetch(
        `${this.API_URL}/api/prompt/stream`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${this.getToken()}`
          },

          body: JSON.stringify({
            input: message,
            mode: normalizedMode,
            effort: window.Memory?.getSettings?.()?.effort?.[normalizedMode] || 3,
            history: cleanHistory.slice(-12)
          }),

          signal: controller.signal
        }
      );

      if (response.status === 401) {
        this.clearToken();
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));

        throw new Error(
          errorData.details ||
          errorData.error ||
          errorData.message ||
          `Erro HTTP ${response.status}`
        );
      }

      if (!response.body) {
        throw new Error(
          "O navegador não conseguiu iniciar a transmissão."
        );
      }

      reader = response.body.getReader();

      const decoder = new TextDecoder();

      let buffer = "";
      let finalResult = null;

      const processEvent = (rawEvent) => {
        const lines = rawEvent.split("\n");

        for (const line of lines) {
          if (!line.startsWith("data:")) {
            continue;
          }

          const rawData = line.slice(5).trim();

          if (!rawData) {
            continue;
          }

          let event;

          try {
            event = JSON.parse(rawData);
          } catch {
            continue;
          }

          if (event.type === "start") {
            onProgress({
              ...event,
              type: "start",
              mode: normalizedMode
            });
          }

          else if (event.type === "progress") {
            onProgress({
              ...event,
              type: "progress",
              mode: normalizedMode
            });
          }

          else if (event.type === "complete") {
            finalResult = event.result || event.data || event;
          }

          else if (event.type === "error") {
            throw new Error(
              event.message ||
              event.error ||
              "Ocorreu um erro durante a geração."
            );
          }
        }
      };

      while (true) {
        const { value, done } = await reader.read();

        if (done) {
          break;
        }

        buffer += decoder.decode(value, {
          stream: true
        });

        buffer = buffer.replace(/\r\n/g, "\n");

        let separatorIndex;

        while ((separatorIndex = buffer.indexOf("\n\n")) !== -1) {
          const rawEvent = buffer.slice(0, separatorIndex);

          buffer = buffer.slice(separatorIndex + 2);

          processEvent(rawEvent);
        }
      }

      buffer += decoder.decode();

      if (buffer.trim()) {
        processEvent(buffer);
      }

      if (!finalResult) {
        throw new Error(
          "A transmissão terminou sem uma resposta completa."
        );
      }

      return finalResult;

    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error(
          `O modo ${modeConfig.name} ultrapassou o tempo limite.`
        );
      }

      throw error;

    } finally {
      if (timeout !== null) {
        clearTimeout(timeout);
      }

      if (reader) {
        reader.releaseLock();
      }
    }
  },

  async checkConnection() {
    return this.request("/api/status", {}, "GET");
  },

  logout() {
    this.clearToken();
  }
};

window.DSAI = DSAI;
