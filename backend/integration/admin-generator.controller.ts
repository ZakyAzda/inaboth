import { Body, Controller, HttpCode, Inject, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { ApiError } from "./common";
import {
  InvalidGeneratorDraft,
  prepareGeneratorDraft,
} from "./generator-draft";
import { RUNTIME, Runtime } from "./runtime";

/** Copy to backend/src in the real InaBooth backend and register in app.ts. */
@Controller("v1/admin/catalog")
export class AdminGeneratorController {
  constructor(@Inject(RUNTIME) private readonly runtime: Runtime) {}

  @Post("generator/validate")
  @HttpCode(200)
  async validate(@Req() request: Request, @Body() input: unknown) {
    await this.runtime.admin.require(request, "catalog.write");
    try {
      const { frame, campaign } = prepareGeneratorDraft(input);
      return { frame, campaign };
    } catch (error) {
      if (!(error instanceof InvalidGeneratorDraft)) throw error;
      throw Object.assign(new ApiError("INVALID_FRAME", 422), {
        problems: error.problems,
      });
    }
  }
}
