const express = require('express')
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const app = express()
const port = 4000;
const admin = require("firebase-admin");
const serviceAccount = require("./serviceKey.json");
const cors = require('cors')
require('dotenv').config()
app.use(cors())
app.use(express.json())


admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});


const uri = `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@cluster0.1yqh28p.mongodb.net/?appName=Cluster0`;
// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});


const verifyToken = async (req, res, next) => {
    const authorization = req.headers.authorization;
    // console.log(authorization)
    if (!authorization) {
        return res.status(401).send({ message: 'unauthorized access' })
    }
    const token = authorization.split(' ')[1]

    try {
        await admin.auth().verifyIdToken(token);
        next()
    }
    catch {
        return res.status(401).send({ message: 'unauthorized access' })
    }
}


async function run() {
    try {
        await client.connect();
        await client.db("admin").command({ ping: 1 });

        const db = client.db('model_db')
        const modelCollection = db.collection('models')
        const downloadCollection = db.collection('downloads')

        // find
        app.get('/models', async (req, res) => {
            const cursor = modelCollection.find()
            const result = await cursor.toArray()
            res.send(result)
        })
        // find one for particular data
        app.get('/models/:id', verifyToken, async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) }
            const result = await modelCollection.findOne(query)
            res.send(result)
        })

        // post
        // insert one
        app.post('/models', async (req, res) => {
            const data = req.body;
            const result = await modelCollection.insertOne(data)
            res.send(result)
        })

        // put or update
        app.put('/models/:id', async (req, res) => {
            const id = req.params.id;
            const data = req.body;
            const filter = { _id: new ObjectId(id) };
            const update = {
                $set: data
            }
            const result = await modelCollection.updateOne(filter, update)
            res.send(result)
        })

        // delete 
        // delete one
        app.delete('/models/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await modelCollection.deleteOne(query)
            res.send(result)
        })

        // latest 6
        // find or get
        app.get('/latest-models', async (req, res) => {
            try {
                const result = await modelCollection.find().sort({ created_at: -1 }).limit(6).toArray();
                res.send(result);
            } catch (err) {
                console.error(err);
                res.status(500).send({ error: "Failed to fetch latest models" });
            }
        });

        app.get('/my-models', verifyToken, async (req, res) => {
            const email = req.query.email;
            const result = await modelCollection.find({ created_by: email }).toArray()
            res.send(result);
        })

        app.post('/downloads/:id', async (req, res) => {
            const data = req.body;
            const id = req.params.id;
            // send data to mongodb
            const result = await downloadCollection.insertOne(data);


            // update 
            const filter = { _id: new ObjectId(id) }
            const update = {
                $inc: {
                    downloads: 1
                }
            }
            const downloadCounted = await modelCollection.updateOne(filter, update)
            res.send({ result, downloadCounted })
        })

        app.get('/my-downloads', verifyToken, async (req, res) => {
            const email = req.query.email;
            const result = await downloadCollection.find({ download_by: email }).toArray()
            res.send(result);
        })


        app.get("/search", async (req, res) => {
            const search_text = req.query.search
            const result = await modelCollection.find({ name: { $regex: search_text, $options: "i" } }).toArray()
            res.send(result)
        })


        console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {
        // Ensures that the client will close when you finish/error
        // await client.close();
    }
}
run().catch(console.dir);




app.get('/', (req, res) => {
    res.send("server is running fine!")
})
app.listen(port, () => {
    console.log(`Server is running on ${port}`)
})
