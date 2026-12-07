
const {
    Client,
    GatewayIntentBits,
    SlashCommandBuilder,
    REST,
    Routes,
    AttachmentBuilder
} = require("discord.js");

const { createCanvas, loadImage } = require("canvas");
const { parseGIF, decompressFrames } = require("gifuct-js");
const GIFEncoder = require("gif-encoder-2");
const fs = require("fs");

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

const TOKEN = "MTU3OTU2NTk4MDg2MDk0MDMyOQ.GiXgUP.cTHYc3xRRYz1TaUnkbA3pvsSo0N3Bo4CkY_rVY";
const CLIENT_ID = "1579565980860940329";
const GUILD_ID = "1540153329072472184";

// Register slash command
const command = new SlashCommandBuilder()
    .setName("tomato")
    .setDescription("Throw tomatoes at someone's profile picture!")
    .addUserOption(option =>
        option
            .setName("user")
            .setDescription("The user to tomato")
            .setRequired(true)
    );

const rest = new REST({ version: "10" }).setToken(TOKEN);

async function registerCommand() {
    await rest.put(
        Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
        { body: [command.toJSON()] }
    );
}

// Generate GIF
async function createTomatoGif(avatarURL) {
    const avatar = await loadImage(avatarURL);

    const gifBuffer = fs.readFileSync("./tomato.gif");
    const gif = parseGIF(gifBuffer);
    const frames = decompressFrames(gif, true);

    const width = 512;
    const height = 512;

    const encoder = new GIFEncoder(width, height);
    encoder.setRepeat(0);
    encoder.setDelay(100);
    encoder.setQuality(10);

    const chunks = [];
    encoder.on("data", chunk => chunks.push(chunk));

    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    encoder.start();

    for (const frame of frames) {
        ctx.clearRect(0, 0, width, height);

        // Draw user's profile picture
        ctx.save();
        ctx.beginPath();
        ctx.arc(256, 256, 256, 0, Math.PI * 2);
        ctx.clip();

        ctx.drawImage(avatar, 0, 0, width, height);
        ctx.restore();

        // Draw tomato frame
        const frameCanvas = createCanvas(
            frame.dims.width,
            frame.dims.height
        );

        const frameCtx = frameCanvas.getContext("2d");

        const imageData = frameCtx.createImageData(
            frame.dims.width,
            frame.dims.height
        );

        imageData.data.set(frame.patch);
        frameCtx.putImageData(imageData, 0, 0);

        ctx.drawImage(
            frameCanvas,
            frame.dims.left,
            frame.dims.top
        );

        encoder.setDelay(frame.delay || 100);
        encoder.addFrame(ctx);
    }

    encoder.finish();

    return Buffer.concat(chunks);
}

client.once("ready", async () => {
    console.log(`Logged in as ${client.user.tag}`);
    await registerCommand();
    console.log("Tomato command registered!");
});

client.on("interactionCreate", async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== "tomato") return;

    await interaction.deferReply();

    try {
        const user = interaction.options.getUser("user");

        const avatarURL = user.displayAvatarURL({
            extension: "png",
            size: 512
        });

        const gif = await createTomatoGif(avatarURL);

        const attachment = new AttachmentBuilder(gif, {
            name: "tomatoed.gif"
        });

        await interaction.editReply({
            content: `🍅 **${user.username}** has been tomatoed!`,
            files: [attachment]
        });

    } catch (error) {
        console.error(error);
        await interaction.editReply(
            "Something went wrong while throwing tomatoes!"
        );
    }
});

client.login(TOKEN);
