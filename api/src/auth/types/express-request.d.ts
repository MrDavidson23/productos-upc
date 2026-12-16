import { JwtPayload } from '../jwt-payload.interface';

// Augmenta el Request de Express para poder tipar `request.user` sin `any`
// (lo setea JwtAuthGuard, lo lee @CurrentUser()).
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export {};
