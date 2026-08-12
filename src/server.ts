import dotenv from 'dotenv';
// import cors from 'cors';
import app from './app';
// const app = express();
// app.use(cors());
dotenv.config();

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
