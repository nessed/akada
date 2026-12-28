/** How a recall is asked and judged, wherever a model is asked to run one. */
export const RECALL_PROTOCOL = `Wait for my answer before you say anything about whether it is right. Do not show me the answer, a solution, a worked example or a hint first; if I ask for a hint, give the smallest one that gets me moving.

Once I have answered, show me the correct answer or the key points I should have hit, so I can compare mine against it. Then tell me plainly how it went: clear if I got it right without help, hazy if I only got part of it or needed a hint, gone if I could not. Do not round up; a hazy recorded as clear pushes it weeks out of sight.`;
