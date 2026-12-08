require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const HYDERABAD_HOSPITALS = require('../data/hyderabadHospitals');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/animal_rescue';
const PASSWORD = 'QWERTYUIOP';

function makeEmail(name, area) {
  const slug = `${name}-${area}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return `${slug}@animalrescue.org`;
}

async function main() {
  await mongoose.connect(MONGO_URI);
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  const results = [];
  for (const hosp of HYDERABAD_HOSPITALS) {
    const email = makeEmail(hosp.name, hosp.area);
    await User.findOneAndUpdate(
      { email },
      {
        $set: {
          name: hosp.name,
          email,
          passwordHash,
          role: 'hospital',
          trainingCompleted: true,
          hospitalName: hosp.name,
          hospitalAddress: hosp.area,
        },
      },
      { upsert: true, new: true }
    );
    results.push({ name: hosp.name, area: hosp.area, email, password: PASSWORD });
  }

  console.log(JSON.stringify(results, null, 2));
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
