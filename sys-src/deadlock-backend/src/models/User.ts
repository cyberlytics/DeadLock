import mongoose, { Schema, Document } from 'mongoose'
import { INITIAL_ELO } from '../services/elo'

export interface IUser extends Document {
  email: string;
  username: string;
  passwordHash: string;
  createdAt: Date;
  totpSecret?: string;
  totpEnabled: boolean;
  currentChallenge?: string;
  attackerElo: number;
  defenderElo: number;
  attackerMatchesPlayed: number;
  defenderMatchesPlayed: number;
  registrationExpiresAt?: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 20,
      match: /^[a-zA-Z0-9_-]{3,20}$/,
    },
    passwordHash: { type: String, required: true },
    totpSecret: { type: String },
    totpEnabled: { type: Boolean, default: false },
    currentChallenge: { type: String },
    attackerElo: { type: Number, default: INITIAL_ELO },
    defenderElo: { type: Number, default: INITIAL_ELO },
    attackerMatchesPlayed: { type: Number, default: 0 },
    defenderMatchesPlayed: { type: Number, default: 0 },
    // TTL field: when set, MongoDB auto-deletes this document after the date passes.
    // Used to expire orphaned passkey-new registration stubs that never completed.
    registrationExpiresAt: { type: Date, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } },
)

export const UserModel = mongoose.model<IUser>('User', userSchema)
