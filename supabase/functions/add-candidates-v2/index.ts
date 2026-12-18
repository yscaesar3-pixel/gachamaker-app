import { handleAdd } from "../_shared/addCandidatesV2.ts";
Deno.serve(req=>handleAdd(req,false));
