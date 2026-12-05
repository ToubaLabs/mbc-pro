import { configFrom, createHandler } from "./app.js";
import { d1 } from "./db.js";
import { createNotifier } from "./notify.js";

export default {
  fetch(request, env, ctx) {
    const config = configFrom(env);
    const notifier = createNotifier({
      endpoint: config.formspreeEndpoint,
      siteUrl: config.siteUrl,
      resendApiKey: config.resendApiKey,
      mailFrom: config.mailFrom,
    });
    return createHandler({ db: d1(env.DB), notifier, config })(request, ctx);
  },
};
