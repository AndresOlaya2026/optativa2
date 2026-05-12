<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\User;
use App\Models\Profile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $data = $request->validate([
            'name' => 'required',
            'email' => 'required|email|unique:users',
            'password' => 'required',
            'username' => 'required|unique:profiles,username'
        ]);

        try {
            $result = DB::transaction(function () use ($data) {
                $user = User::create([
                    'name' => $data['name'],
                    'email' => $data['email'],
                    'password' => $data['password'],
                ]);

                Profile::create([
                    'user_id' => $user->id,
                    'username' => $data['username']
                ]);

                $token = $user->createToken('mobile')->plainTextToken;

                return [
                    'user' => $user->load('profile'),
                    'token' => $token,
                ];
            });

            return response()->json($result, 201);
        } catch (\Throwable $e) {
            Log::error('No se pudo registrar', [
                'message' => $e->getMessage(),
                'data' => $data,
            ]);

            return response()->json([
                'message' => 'No se pudo registrar'
            ], 500);
        }
    }

    public function login(Request $request)
    {
        $data = $request->validate([
            'email'=>'required|email',
            'password'=>'required'
        ]);

        Log::info('Login attempt', [
            'email' => $data['email'],
            'password_length' => strlen($data['password']),
        ]);

        $user = User::where('email', $data['email'])->first();

        Log::info('Login user lookup', [
            'email' => $data['email'],
            'user_found' => (bool) $user,
            'user_id' => $user?->id,
        ]);

        $passwordMatches = $user ? password_verify($data['password'], $user->password) : false;

        Log::info('Login password check', [
            'email' => $data['email'],
            'password_matches' => $passwordMatches,
        ]);

        if (! $user || ! $passwordMatches) {
            return response()->json(['message'=>'Credenciales inválidas'], 401);
        }

        $token = $user->createToken('mobile')->plainTextToken;
        return response()->json(['user'=>$user,'token'=>$token]);
    }

    public function me(Request $request)
    {
        return $request->user()->load('profile');
    }
}
