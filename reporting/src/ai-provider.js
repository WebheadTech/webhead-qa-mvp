/**
 * Optional AI enrichment contract. Reporting never requires an AI provider.
 * Providers must return plain data and must not mutate the supplied payload.
 */
export class AIProvider {
  constructor({ enabled = false, name = "disabled" } = {}) {
    this.enabled = enabled;
    this.name = name;
  }

  async enrich(_payload) {
    return null;
  }
}

export class DisabledAIProvider extends AIProvider {
  constructor() {
    super({ enabled: false, name: "disabled" });
  }
}

/**
 * Adapter for an explicitly supplied function (for example a locally hosted
 * model). Nothing calls a network service unless the application injects one.
 */
export class CallbackAIProvider extends AIProvider {
  constructor(callback, { name = "custom-callback" } = {}) {
    if (typeof callback !== "function") {
      throw new TypeError("CallbackAIProvider requires a function");
    }
    super({ enabled: true, name });
    this.callback = callback;
  }

  async enrich(payload) {
    return this.callback(structuredClone(payload));
  }
}
