import { Injectable } from '@nestjs/common';
import { parseSettings } from './settings';

export { parseSettings } from './settings';

@Injectable()
export class AppConfig {
  readonly settings = parseSettings(process.env);
}
