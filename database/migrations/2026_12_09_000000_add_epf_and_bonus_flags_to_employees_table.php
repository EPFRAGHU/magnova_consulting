<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Additive: everyone keeps EPF and bonus exactly as before. Untick for reliever candidates and similar.
        Schema::table('employees', function (Blueprint $table) {
            $table->boolean('epf_applicable')->default(true);
            $table->boolean('bonus_applicable')->default(true);
        });
    }

    public function down(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->dropColumn(['epf_applicable', 'bonus_applicable']);
        });
    }
};
