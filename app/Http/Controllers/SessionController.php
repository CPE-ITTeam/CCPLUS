<?php

namespace App\Http\Controllers;
use Illuminate\Http\Request;

class SessionController extends BaseController
{
    /* Accept one/more key-value pairs and set in the session
     *
     * @param  \Illuminate\Http\Request  $request
     */
    public function update(Request $request)
    {
        $input = $request->input('data');
        if (!is_array($input)) {
            $input = $request->only(['conso_id', 'ccp_key']);
        }
        if (!empty($input)) {
            session($input);
        }
        return response()->json(['result' => true]);
    }

}
