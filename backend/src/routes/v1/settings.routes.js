import { Router } from 'express';
import { getSettings, updateSettings } from '../../controllers/settings.controller.js';
import { validate } from '../../middlewares/validate.js';
import { updateSettingsBodySchema } from '../../validators/settings.validator.js';

const router = Router();

router.get('/', getSettings);
router.put('/', validate({ body: updateSettingsBodySchema }), updateSettings);

export default router;
