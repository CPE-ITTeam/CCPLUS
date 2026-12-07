<?php

namespace App\Http\Controllers;

use App\Models\Consortium;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SessionController extends BaseController
{
    /**
     * Validate and store active consortium context in the user session.
     */
    public function update(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isServerAdmin(), 403);

        $payload = is_array($request->input('data'))
            ? $request->input('data')
            : $request->only(['conso_id', 'ccp_key']);

        $validated = validator($payload, [
            'conso_id' => ['required', 'integer'],
            'ccp_key'  => ['required', 'string', 'max:64'],
        ])->validate();

        // Verify the consortium exists on globaldb, is active, and matches ccp_key
        $consortium = Consortium::where('id', $validated['conso_id'])
            ->where('ccp_key', $validated['ccp_key'])
            ->where('is_active', 1)
            ->first();

        abort_unless($consortium !== null, 422, 'Invalid or inactive consortium selection.');

        session([
            'conso_id' => $consortium->id,
            'ccp_key'  => $consortium->ccp_key,
        ]);

        return response()->json(['result' => true]);
    }
}
