# Blackwater Wyrm recovery

## Art review

The baseline is the previously shipped Blackwater GLB. From the side its thick forelimbs, nearly absent waist, tightly packed rows of bulbous scutes and cylindrical tail made it read like a heavy lizard. From the front the head sat directly above the chest, and the small lateral eyes disappeared under the horns.

The new design has a rib cage, lumbar tuck and elevated shoulder, three weight-bearing toes on each foot, a hooked upper jaw, a forked temple crown and an arched dorsal sail that flattens into the swimming tail. Slate skin, a buff throat and copper membranes separate the large forms at gameplay distance. The crown, fin and jaw preserve their silhouettes through a bite windup.

| Matched neutral views | Art-foundation GLB | Rebuilt GLB |
| --- | --- | --- |
| Head on | [Front](before-front.jpg) | [Front](after-front.jpg) |
| Profile | [Side](before-side.jpg) | [Side](after-side.jpg) |
| Three-quarter | [Three-quarter](before-three-quarter.jpg) | [Three-quarter](after-three-quarter.jpg) |
| Bite windup, frame 22 | [Jaw and orbit](before-bite.jpg) | [Jaw and orbit](after-bite.jpg) |

All photographs come from re-imported GLBs with the same cameras, lights, action and frame. The first rebuild gave the animal its axial silhouette but left flat shields hovering above the narrow snout. Casting the shield vertices onto the sculpt fixed the gaps. A second head-on review led to higher, outward-turning horn tips, forward-facing eyes, darker orbital markings and a more closed resting jaw. [Intermediate reviews](iteration-review.jpg) · [Sweep, frame 8](after-sweep.jpg)

The remaining constraint is the inherited movement. Its short neck and wide ankle stance produce a compact, reptilian gait. The cheeks flare together as two gill fans, and the sail follows the spine without independent secondary motion. The design works best as a ground-based aquatic ambush creature seen from combat distance. Facial acting and hero close-ups would warrant dedicated facial and soft-tissue animation.

## Export evidence

| Measurement | Rebuilt GLB |
| --- | --- |
| Scale, width × height × length | 1.608 × 2.103 × 4.529 m |
| Geometry | 43,262 triangles, 7 skinned material groups, 3 packed images |
| Binary | 3,238,136 bytes |
| Rig | 23 bones, 8 source clips |
| Movement verification | 21 samples per clip, five measured joints, both windup/strike transition matrices checked |

The Blender check reopens the packed source, imports its export, checks each skinned group's weights and vertex pigmentation, and compares clip durations and sampled travel against Chapter One's original rig. The new silhouette retains the prior footprint width and uses additional height for the crest. [Measurements and GLB hash](roundtrip.json) · [Source and reproduction](../../../../tools/hollow-kingdom/art-library/creatures/BLACKWATER.md)
