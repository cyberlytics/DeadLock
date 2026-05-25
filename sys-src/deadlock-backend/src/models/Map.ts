import mongoose, { Schema, Document, Types } from 'mongoose'

export interface IMap extends Document {
  title: string;
  creatorId?: Types.ObjectId;
  cols: number;
  rows: number;
  tiles: number[];
  createdAt: Date;
}

const mapSchema = new Schema<IMap>(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    creatorId: { type: Schema.Types.ObjectId, ref: 'User', required: false },
    cols: { type: Number, required: true },
    rows: { type: Number, required: true },
    tiles: {
      type: [Number],
      required: true,
      validate: {
        validator: (v: number[]) => Array.isArray(v) && v.length > 0,
        message: 'tiles must not be empty',
      },
    },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } },
)

export const MapModel = mongoose.model<IMap>('Map', mapSchema)
