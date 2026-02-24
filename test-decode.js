const express = require('express');
const bodyParser = require('body-parser');
const app = express();
app.use(bodyParser.urlencoded({ extended: true, limit: '500mb' }));
app.post('/test', (req, res) => {
  console.log("req.body.message = ", req.body.message);
  res.send('ok');
});
app.listen(3001, () => {
  fetch('http://localhost:3001/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams([['message', '<html>\nhi\n</html>']]).toString()
  });
});
