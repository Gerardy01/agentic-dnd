import { Router } from 'express';
import { authenticate, validateRequest } from '@/utils/middleware';
import { CreateCharacterSchema, GenerateRandomCharacterSchema } from '@/schema/characterSchema';
import CharacterController from '@/controller/character.controller';
import { aiLimiter } from '@/utils/rateLimit';

const characterRoutes = Router();

characterRoutes.get(
  '/campaign/:campaignId',
  authenticate,
  CharacterController.getCharacters,
);

characterRoutes.post(
  '/campaign/:campaignId',
  authenticate,
  validateRequest(CreateCharacterSchema),
  CharacterController.createCharacter,
);

characterRoutes.post(
  '/campaign/:campaignId/random', aiLimiter,
  authenticate,
  validateRequest(GenerateRandomCharacterSchema),
  CharacterController.generateRandomCharacter,
);

export default characterRoutes;
