import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

export type GlosaryDocument = Glosary & Document;

@Schema({
  collection: 'glosary',
  timestamps: false,
  versionKey: false,
})
export class Glosary {
  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ required: true })
  errorMessage: string;

  @Prop()
  scenario?: string;

  @Prop({ default: Date.now })
  createdAt: Date;

  @Prop({ default: Date.now })
  updatedAt: Date;
}

export const GlosarySchema = SchemaFactory.createForClass(Glosary);
GlosarySchema.index({ code: 1 });