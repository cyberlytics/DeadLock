import mongoose, { Schema, Document } from 'mongoose'

export interface IUser extends Document {
  email: string;
  username: string;
  passwordHash: string;
  createdAt: Date;
  totpSecret?: string;
  totpEnabled: boolean;
  currentChallenge?: string;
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
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } },
)

export const UserModel = mongoose.model<IUser>('User', userSchema)
