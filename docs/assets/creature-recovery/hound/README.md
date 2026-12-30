# Fen Hound

The project had no shipped canine skin, rig or catalogue entry when this pass began. The three study photographs are the first working hound made here. They use the same cameras, exposure and floor as the finished asset. The intermediate groom photograph records a rejected version.

| View | First sculpt | Delivered GLB |
| --- | --- | --- |
| Front | [Study](study-front.jpg) | [Final](final-front.jpg) |
| Side | [Study](study-side.jpg) | [Final](final-side.jpg) |
| Three-quarter | [Study](study-three-quarter.jpg) | [Final](final-three-quarter.jpg) |

## Review and changes

The study had a narrow, almost tubular muzzle, a blunt lower jaw and bead-like eyes. Flat muscle end caps left shelves at the scapula and rump. The smoothed toes merged into slippers. In the side view the throat, flank and tail all shared one surface colour.

The replacement joins the rib cage, neck, skull, thighs and limbs into a continuous remeshed skin. Lower muscle origins turn into the torso, the belly tucks behind the ribs, and the hind legs have a stifle, hock and straight metatarsus. Four toe beds and short claws define each contact surface. The muzzle has a shaped stop, whisker pads and attached nose leather. The separate mandible opens through a short bite. The brown-grey coat carries a darker saddle and tail tip, a light bib and cream whisker beds.

The first groom produced pale plaques on the cheeks and a banded chest when viewed head-on. The next revision changed fur projection across the chest, legs and back and narrowed the cheek strands. A final head pass modelled the lid rolls around the actual socket and blended the rear corner of the eye into the temple. One ear has a split rim. [Rejected groom](rejected-groom.jpg) · [Final head](final-head.jpg) · [Bite](final-bite.jpg)

At normal third-person distance the pricked ears, down-carried brush and digitigrade stance read as a rangy hostile hound. In a sustained face close-up the ear bowls are simple, the lip line changes little along the jaw and the fur stays close to the head. The hindquarter muscle and static brush profile remain somewhat angular in exact side view. The attack is a single head-and-neck snap. A feature cinematic or a fight built around this animal would benefit from sculpted expression targets and additional attack and recovery poses.

## Source and verification

Run from the repository root using Blender 5.2. The main command builds the packed source, reopens it to export, independently reimports the GLB, samples all four actions and photographs the delivered model.

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
$hound = 'tools/hollow-kingdom/art-library/creatures/fen_hound.py'
& $blender -b -t 3 --python-exit-code 1 -P $hound
```

Append `-- --export-only` to publish edits made directly in the saved Blender file, `-- --verify-only` to measure the delivered GLB, or `-- --study` to recreate the first sculpt and its three photographs. The study GLB goes to the ignored test-results directory. All geometry, coat pixels and actions are original to this project.

The delivered asset uses glTF +Z forward and metre units. Its six primitives share 26 joints. The separate Idle, Walk, Run and Attack actions were replayed after import. Normalized skin weights, joint travel and loop endpoints are checked. Sampling the deformed front-left sole caught 29 mm of ground penetration in the first run. After the correction, the same sole is 4–47 mm from the floor in Walk and 4–96 mm in Run. [Round-trip measurements](roundtrip.json)

This approach can produce a gameplay hound when an artist authors the species profile, joint envelope, coat direction and facial landmarks. The rejected sculpt and groom show where applying a generic quadruped mesh or a single fur projection loses the animal.
