import { Request, Response, NextFunction } from 'express';
import { identityService } from '../services/identity.service';
import { identifyRequestSchema } from '../validators/identify.schema';

export class IdentifyController {
  async identify(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validatedData = identifyRequestSchema.parse(req.body);

      const result = await identityService.identify(validatedData);

      res.status(200).json({
        contact: {
          primaryContatctId: result.primaryContactId,
          emails: result.emails,
          phoneNumbers: result.phoneNumbers,
          secondaryContactIds: result.secondaryContactIds,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

export const identifyController = new IdentifyController();
