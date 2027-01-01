#version 330
#extension GL_ARB_separate_shader_objects : require

#include <minecraft:fog.glsl>
#include <minecraft:globals.glsl>
#include <minecraft:projection.glsl>
#include <minecraft:sample_lightmap.glsl>
#include <minecraft:terrainglobals.glsl>
#ifndef MULTIDRAW_TERRAIN
    #include <minecraft:chunksection.glsl>
#endif

// ===== AYARLAR (0.0 = kapali) =====
#define LEAF_WAVE   0.035   // yaprak sallanmasi (blok)
#define PLANT_WAVE  0.09    // cimen / cicek / ekin sallanmasi (blok)
#define WATER_WAVE  0.035   // su dalgasi (blok)
#define SHADE       0.36    // agac ve cati alti golge koyulugu
#define AO_BOOST    0.16    // kose golgeleri
// ==================================

layout(location = 0) in vec3 Position;
layout(location = 1) in vec4 Color;
layout(location = 2) in vec2 UV0;
layout(location = 3) in ivec2 UV2;
#ifdef MULTIDRAW_TERRAIN
layout(location = 4) in ivec3 ChunkPosition;
layout(location = 5) in float ChunkVisibility;
#endif

#ifndef OIT_ALPHA_ONLY
uniform sampler2D Sampler2;
#endif

layout(location = 0) out float sphericalVertexDistance;
layout(location = 1) out float cylindricalVertexDistance;
layout(location = 2) out vec4 vertexColor;
layout(location = 3) out vec2 texCoord0;
layout(location = 4) out float chunkVisibility;
layout(location = 5) out float waterSheen;

// Models in this pack put plant UVs 1/8 texel off the texel grid; everything else sits on it.
bvec2 uvMarker(vec2 uv) {
    vec2 f = abs(fract(uv * vec2(TextureSize)) - 0.5);
    return lessThan(abs(f - 0.375), vec2(0.02));
}

void main() {
    vec3 pos = Position + (ChunkPosition - CameraBlockPos) + CameraOffset;

    // The phase repeats every 64 blocks and every game day, so it never jumps or loses precision.
    vec3 wp = (Position + vec3(ChunkPosition & 63)) * (6.2831853 / 64.0);
    float t = GameTime * 6.2831853;
    bool bluish = Color.b > Color.r * 1.2;
    bvec2 marker = uvMarker(UV0);
    waterSheen = 0.0;
    if (marker.y && !bluish) {
        float gust = 0.65 + 0.35 * sin(wp.x * 2.0 + wp.z * 3.0 + t * 130.0);
        vec2 sway = vec2(sin(wp.x * 7.0 + wp.y * 5.0 + wp.z * 4.0 + t * 420.0),
                         sin(wp.z * 8.0 + wp.y * 4.0 - wp.x * 3.0 + t * 350.0));
        pos.xz += sway * gust * (marker.x ? LEAF_WAVE : PLANT_WAVE);
    } else if (bluish && abs(fract(Position.y) - 0.8885) < 0.004) {
        pos.y += WATER_WAVE * (sin(wp.x * 9.0 + wp.z * 5.0 + t * 380.0) + sin(wp.z * 11.0 - wp.x * 4.0 + t * 290.0) - 0.6);
        float facing = clamp(abs(pos.y) / max(length(pos), 0.001), 0.0, 1.0);
        waterSheen = (1.0 - facing) * (1.0 - facing) * clamp(float(UV2.y) / 240.0, 0.0, 1.0);
    }
    gl_Position = ProjMat * ModelViewMat * vec4(pos, 1.0);

    sphericalVertexDistance = fog_spherical_distance(pos);
    cylindricalVertexDistance = fog_cylindrical_distance(pos);
    #ifndef OIT_ALPHA_ONLY
    vertexColor = Color * sample_lightmap(Sampler2, UV2);
    // Cheap shadows: sky light already drops under trees and roofs, so exaggerate that step.
    vec2 light = clamp(vec2(UV2) / 240.0, 0.0, 1.0);
    float openness = max(smoothstep(0.78, 1.0, light.y), light.x);
    float ao = max(Color.r, max(Color.g, Color.b));
    vertexColor.rgb *= mix(1.0 - SHADE, 1.0, openness) * mix(1.0 - AO_BOOST, 1.10, ao);
    #else
    vertexColor = Color;
    #endif
    texCoord0 = UV0;

    const float chunkFullyVisibleRange = 16.0;
    float dist = length(pos);
    chunkVisibility = mix(1.0, ChunkVisibility, clamp((dist - chunkFullyVisibleRange) / chunkFullyVisibleRange, 0.0, 1.0));
}
