const app  = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Finance Dashboard API running on http://localhost:${PORT}`);
  console.log(`Run "npm run seed" to populate demo data.`);
});
