import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const studentSchema = new mongoose.Schema({}, { strict: false });
const Student = mongoose.model('Student', studentSchema);

async function migrate() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');

    const result = await Student.updateMany(
      { department: { $exists: true } },
      { $rename: { department: 'branch' } }
    );
    console.log(`Migrated ${result.modifiedCount} students.`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

migrate();
