import type { Request, Response } from 'express';
import type {
  AdvertisementQuery,
  CreateAdvertisementInput,
  UpdateAdvertisementInput,
} from '@icmp/shared';
import * as svc from '../services/advertisementService';
import { actorFrom } from '../middleware/auth';
import { validatedQuery } from '../middleware/validate';
import { created, ok } from '../utils/http';

export async function list(req: Request, res: Response) {
  const result = await svc.listAdvertisements(validatedQuery<AdvertisementQuery>(req));
  return ok(res, result);
}

export async function getOne(req: Request, res: Response) {
  const ad = await svc.getAdvertisement(req.params.id);
  return ok(res, ad);
}

export async function create(req: Request, res: Response) {
  const ad = await svc.createAdvertisement(actorFrom(req), req.body as CreateAdvertisementInput);
  return created(res, ad, 'Advertisement created');
}

export async function update(req: Request, res: Response) {
  const ad = await svc.updateAdvertisement(
    actorFrom(req),
    req.params.id,
    req.body as UpdateAdvertisementInput,
  );
  return ok(res, ad, 'Advertisement updated');
}

export async function close(req: Request, res: Response) {
  const ad = await svc.closeAdvertisement(actorFrom(req), req.params.id);
  return ok(res, ad, 'Advertisement closed');
}

export async function publish(req: Request, res: Response) {
  const ad = await svc.publishAdvertisement(actorFrom(req), req.params.id);
  return ok(res, ad, 'Advertisement published');
}

export async function archive(req: Request, res: Response) {
  const ad = await svc.archiveAdvertisement(actorFrom(req), req.params.id);
  return ok(res, ad, 'Advertisement archived');
}

export async function remove(req: Request, res: Response) {
  await svc.deleteAdvertisement(actorFrom(req), req.params.id);
  return ok(res, { deleted: true }, 'Advertisement deleted');
}
