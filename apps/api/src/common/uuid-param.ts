import { Param } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from './zod-validation.pipe.js';

/** Mengambil ID dari URL dan menolaknya jika bukan UUID. */
export const UuidParam = (name: string) => Param(name, new ZodValidationPipe(z.uuid()));
