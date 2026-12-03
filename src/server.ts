import { app } from "./app";
import { config } from "./config";
import dbinit from "./config/db";

const main = async() => {
 await dbinit();
  app.listen(config.port, () => {
    console.log(`EventHive server is listening on port ${config.port}`);
  });
};

main();
