const video = document.getElementById('video');
const jokowiAudio = new Audio('./audio/lawan.mp3');
const prabowoAudio = new Audio('./audio/wowo.mp3');

let isJokowiPlaying = false;
let isPrabowoPlaying = false;

function playAudio(label) {
    // jika audio masih diputar, abaikan
    if (isJokowiPlaying || isPrabowoPlaying) return;

    if (label === 'jokowi') {
        isJokowiPlaying = true;
    } else if (label === 'prabowo') {
        isPrabowoPlaying = true;
    }

    if (label === 'jokowi') {
        jokowiAudio.currentTime = 0;
        jokowiAudio.play();
    } else if (label === 'prabowo') {
        prabowoAudio.currentTime = 0;
        prabowoAudio.play();
    }

    // reset ketika selesai
    jokowiAudio.onended = () => {
        isJokowiPlaying = false;
    };
    prabowoAudio.onended = () => {
        isPrabowoPlaying = false;
    };
}

Promise.all([
    faceapi.nets.ssdMobilenetv1.loadFromUri('./models'),
    faceapi.nets.faceLandmark68Net.loadFromUri('./models'),
    faceapi.nets.faceRecognitionNet.loadFromUri('./models')
]).then(startVideo).then(faceRecognition).catch((err) => {
    console.error('Error loading models:', err);
});

function startVideo() {
    navigator.mediaDevices.getUserMedia(
        {
            "video": true,
            "audio": false,
        },
    ).then((stream) => {
        video.srcObject = stream;
    }).catch((err) => {
        console.error("Error accessing webcam: ", err);
    });
}

function getLabeledFaceDescriptors() {
    const labels = ['messi', 'ronaldo', 'tien', 'jokowi', 'prabowo'];

    return Promise.all(
        labels.map(async (label) => {
            let descriptions = [];

            for (let i = 1; i <= 2; i++) {
                const imgUrl = `./label/${label}/${i}.jpg`;
                const img = await faceapi.fetchImage(imgUrl);
                const detections = await faceapi.detectSingleFace(img).withFaceLandmarks().withFaceDescriptor();

                descriptions.push(detections.descriptor);
            }
            return new faceapi.LabeledFaceDescriptors(label, descriptions);
        })
    );
}

async function faceRecognition() {
    video.addEventListener('play', async () => {

        const labeledFaceDescriptors =
            await getLabeledFaceDescriptors();

        const faceMatcher =
            new faceapi.FaceMatcher(
                labeledFaceDescriptors,
                0.6
            );

        const canvas =
            faceapi.createCanvasFromMedia(video);

        document.body.append(canvas);

        const displaySize = {
            width: video.width,
            height: video.height
        };

        faceapi.matchDimensions(canvas, displaySize);

        setInterval(async () => {

            const detections = await faceapi
                .detectAllFaces(
                    video,
                    new faceapi.SsdMobilenetv1Options()
                )
                .withFaceLandmarks()
                .withFaceDescriptors();

            const resizedDetections =
                faceapi.resizeResults(
                    detections,
                    displaySize
                );

            const ctx = canvas.getContext('2d');

            ctx.clearRect(
                0,
                0,
                canvas.width,
                canvas.height
            );

            // DRAW FACE BOX
            faceapi.draw.drawDetections(
                canvas,
                resizedDetections
            );

            // DRAW LANDMARK
            // faceapi.draw.drawFaceLandmarks(
            //     canvas,
            //     resizedDetections
            // );

            // FACE RECOGNITION
            const results = resizedDetections.map((d) => {
                return faceMatcher.findBestMatch(
                    d.descriptor
                );
            });

            results.forEach((result, i) => {
                if (result.label === 'jokowi') {
                    playAudio('jokowi');
                } else if (result.label === 'prabowo') {
                    playAudio('prabowo');
                }

                const box = resizedDetections[i].detection.box;

                const drawBox =
                    new faceapi.draw.DrawBox(box, {
                        label: result.toString()
                    });

                drawBox.draw(canvas);
            });

        }, 500);

    });
}

