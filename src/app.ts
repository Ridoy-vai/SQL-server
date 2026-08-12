import express from "express";
import cors from "cors";

// 👇 import each router the same way — adjust the path/filename
//    to match whatever you actually named the files
import productRouter from "./services/products";
import userRouter from "./services/user";
import orderRouter from "./services/orders";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 👇 mount each router at its own base path — same pattern every time
app.use("/products", productRouter);
app.use("/users", userRouter);
app.use("/orders", orderRouter);

app.get("/", (req: express.Request, res: express.Response) => {
  res.json({ success: true, message: "Hello, World!" });
});

export default app;