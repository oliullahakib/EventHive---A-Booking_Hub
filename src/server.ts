import { app } from "./app";

const main = ()=>{
    const port = 8000
    app.listen(port, () => {
  console.log(`EventHive server is listening on port ${port}`)
})
}

main()