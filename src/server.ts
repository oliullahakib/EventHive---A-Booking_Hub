import { app } from "./app";
import { config } from "./config";

const main = ()=>{
    
    app.listen(config.port, () => {
  console.log(`EventHive server is listening on port ${config.port}`)
})
}

main()