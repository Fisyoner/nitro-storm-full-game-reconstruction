#version 330
#extension GL_ARB_separate_shader_objects : require

#include <minecraft:fog.glsl>
#include <minecraft:dynamictransforms.glsl>

layout(location = 0) in float sphericalVertexDistance;
layout(location = 1) in float cylindricalVertexDistance;

layout(location = 0) out vec4 fragColor;

void main() {
    // Deeper sky colour
    vec4 sky = ColorModulator;
    sky.rgb = clamp(mix(vec3(dot(sky.rgb, vec3(0.299, 0.587, 0.114))), sky.rgb, 1.25), 0.0, 1.0);
    fragColor = apply_fog(sky, sphericalVertexDistance, cylindricalVertexDistance, 0.0, FogSkyEnd, FogSkyEnd, FogSkyEnd, FogColor);
}
