export * from "./generated/api";

import * as zod from "zod";
import { GetCurrentAuthUserResponse } from "./generated/api";

const _userShape = GetCurrentAuthUserResponse.shape.user;
const _nonNullUser = _userShape.options[0];
export type AuthUser = zod.infer<typeof _nonNullUser>;
