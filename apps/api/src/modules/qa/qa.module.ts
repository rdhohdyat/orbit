import { Module } from '@nestjs/common';
import { QaRepository } from './qa.repository.js';

/** Terpisah dari modul GitHub karena papan dan laporan sprint juga memakainya. */
@Module({ providers: [QaRepository], exports: [QaRepository] })
export class QaModule {}
