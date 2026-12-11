import { Request, Response } from 'express';
import { DataNotFound, ExistData, NotValid } from '@/utils/exceptions';
import { characterOrchestration } from '@/orchestration';
import { CreateCharacterDTO, GenerateRandomCharacterDTO } from '@/interfaces/ICharacter';

class CharacterController {
  private static parseCampaignId(req: Request): number | null {
    const campaignId = Number(req.params.campaignId);
    if (!req.params.campaignId || isNaN(campaignId)) return null;

    return campaignId;
  }

  private static respondInvalidCampaignId(res: Response): Response {
    return res.status(422).json({
      status: 'failed',
      message: 'campaignId is required and must be a valid number',
      userMessage: '',
    });
  }

  private static respondError(res: Response, e: unknown): Response {
    if (e instanceof DataNotFound) {
      return res.status(404).json({
        status: 'failed',
        message: e.message,
        userMessage: e.message,
      });
    }

    if (e instanceof ExistData) {
      return res.status(409).json({
        status: 'failed',
        message: e.message,
        userMessage: e.message,
      });
    }

    if (e instanceof NotValid) {
      return res.status(422).json({
        status: 'failed',
        message: e.message,
        userMessage: e.message,
      });
    }

    return res.status(500).json({
      status: 'failed',
      message: 'Internal server error',
      userMessage: '500',
      errors: e,
    });
  }

  static async getCharacters(req: Request, res: Response): Promise<Response> {
    try {
      const accountId = req.user?.accountId || '';
      const campaignId = CharacterController.parseCampaignId(req);
      if (campaignId === null) return CharacterController.respondInvalidCampaignId(res);

      const data = await characterOrchestration.getCharacters(campaignId, accountId);

      return res.status(200).json({
        status: 'success',
        message: 'Characters fetched successfully',
        userMessage: '',
        data,
      });
    } catch (e) {
      return CharacterController.respondError(res, e);
    }
  }

  static async createCharacter(req: Request, res: Response): Promise<Response> {
    try {
      const accountId = req.user?.accountId || '';
      const campaignId = CharacterController.parseCampaignId(req);
      if (campaignId === null) return CharacterController.respondInvalidCampaignId(res);

      const body: CreateCharacterDTO = req.body;
      const data = await characterOrchestration.createCharacter(campaignId, accountId, body);

      return res.status(201).json({
        status: 'success',
        message: 'Character created successfully',
        userMessage: '',
        data,
      });
    } catch (e) {
      return CharacterController.respondError(res, e);
    }
  }

  static async generateRandomCharacter(req: Request, res: Response): Promise<Response> {
    try {
      const accountId = req.user?.accountId || '';
      const campaignId = CharacterController.parseCampaignId(req);
      if (campaignId === null) return CharacterController.respondInvalidCampaignId(res);

      const { description } = req.body as GenerateRandomCharacterDTO;
      const data = await characterOrchestration.generateRandomCharacter(campaignId, accountId, description);

      return res.status(200).json({
        status: 'success',
        message: 'Random character generated successfully',
        userMessage: '',
        data,
      });
    } catch (e) {
      return CharacterController.respondError(res, e);
    }
  }
}

export default CharacterController;
