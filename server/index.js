import { config } from "./config.js";
import { app } from "./app.js";

app.listen(config.port, () => {
  console.log(
    `Telehealth AI demo server running at http://localhost:${config.port} (voice provider: ${config.voiceProvider})`,
  );
});
