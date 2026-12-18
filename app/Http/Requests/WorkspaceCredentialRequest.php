<?php

namespace App\Http\Requests;

use App\Models\WorkspaceCredential;
use Illuminate\Foundation\Http\FormRequest;

class WorkspaceCredentialRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:150'],
            'category' => ['required', 'in:'.implode(',', WorkspaceCredential::CATEGORIES)],
            'environment' => ['required', 'in:'.implode(',', WorkspaceCredential::ENVIRONMENTS)],
            'url' => ['nullable', 'string', 'max:500'],
            'username' => ['nullable', 'string', 'max:255'],
            'secret' => ['nullable', 'string', 'max:5000'],
            'notes' => ['nullable', 'string', 'max:10000'],
        ];
    }
}
