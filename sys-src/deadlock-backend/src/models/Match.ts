import mongoose, { Schema, Document, Types } from 'mongoose'

export interface IMatch extends Document {
  userId: Types.ObjectId;
  mapId: string;
  mode: 'local' | 'online' | 'single';
  roundsPlayed: number;
  roundsWonAttacker: number;
  roundsWonDefender: number;
  result: 'win' | 'loss' | 'draw';
  durationSeconds: number;
  flagged: boolean;
  isRanked: boolean;
  createdAt: Date;
}

const matchSchema = new Schema<IMatch>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    mapId: { type: String, required: true },
    mode: { type: String, enum: ['local', 'online', 'single'], required: true },
    roundsPlayed: { type: Number, required: true },
    roundsWonAttacker: { type: Number, required: true, default: 0 },
    roundsWonDefender: { type: Number, required: true, default: 0 },
    result: { type: String, enum: ['win', 'loss', 'draw'], required: true },
    durationSeconds: { type: Number, required: true },
    flagged: { type: Boolean, required: true, default: false },
    isRanked: { type: Boolean, required: true, default: false },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } },
)

export const MatchModel = mongoose.model<IMatch>('Match', matchSchema)
