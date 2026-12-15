import mongoose, { Document, Schema } from 'mongoose';

export interface ICounter extends Document<string> {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

export const Counter = mongoose.model<ICounter>('Counter', counterSchema);

export async function getNextSequence(
  name: string,
  session: mongoose.ClientSession | null = null
): Promise<number> {
  const counter = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true, upsert: true, session: session ?? undefined }
  );
  return counter.seq;
}

export async function generateDocumentCode(
  prefix: string,
  counterKey: string,
  padLength = 6,
  session: mongoose.ClientSession | null = null
): Promise<string> {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(`${counterKey}_${year}`, session);
  return `${prefix}-${year}-${String(seq).padStart(padLength, '0')}`;
}
