import app from "./app.js";
import { startCron } from "./services/cron.js";

const port = process.env.PORT || 5000;
app.listen(port, () => {
  console.log(`RentX server running on port ${port}`);
  startCron();
});
