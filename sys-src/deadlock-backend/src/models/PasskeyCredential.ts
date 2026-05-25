import mongoose, { Schema, Document } from 'mongoose'

export interface IPasskeyCredential extends Document {
  userId: mongoose.Types.ObjectId;
  credentialID: string;
  credentialPublicKey: Buffer;
  counter: number;
  transports?: string[];
  name: string;
  createdAt: Date;
}

const passkeyCredentialSchema = new Schema<IPasskeyCredential>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    credentialID: { type: String, required: true, unique: true },
    credentialPublicKey: { type: Buffer, required: true },
    counter: { type: Number, required: true, default: 0 },
    transports: [{ type: String }],
    name: { type: String, required: true, default: 'Passkey' },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } },
)

export const PasskeyCredentialModel = mongoose.model<IPasskeyCredential>(
  'PasskeyCredential',
  passkeyCredentialSchema,
)
