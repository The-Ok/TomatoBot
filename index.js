
const {
    Client,
    GatewayIntentBits,
    SlashCommandBuilder,
    REST,
    Routes,
    AttachmentBuilder,
    Events
} = require('discord.js');

const { createCanvas, loadImage } = require('@napi-rs/canvas');
const GIFEncoder = require('gifencoder');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { finished } = require('stream/promises');

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

if (!TOKEN || !CLIENT_ID) {
    console.error('Missing DISCORD_TOKEN or CLIENT_ID in Railway Variables!');
    process.exit(1);
}

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

const command = new SlashCommandBuilder()
    .setName('tomato')
    .setDescription('Throw tomatoes at somebody!')
    .addUserOption(option =>
        option
            .setName('user')
            .setDescription('The unfortunate victim')
            .setRequired(true)
    );

async function registerCommand() {
    const rest = new REST({ version: '10' }).setToken(TOKEN);

    const route = GUILD_ID
        ? Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID)
        : Routes.applicationCommands(CLIENT_ID);

    console.log('Registering tomato command...');

    await rest.put(route, {
        body: [command.toJSON()]
    });

    console.log('Tomato command registered successfully!');
}

async function makeTomatoGIF(avatarURL) {
    const width = 512;
    const height = 512;
    const frames = 36;

    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    const avatar = await loadImage(avatarURL);

    const filePath = path.join(
        os.tmpdir(),
        `tomato-${Date.now()}.gif`
    );

    const encoder = new GIFEncoder(width, height);
    const output = fs.createWriteStream(filePath);

    encoder.createReadStream().pipe(output);

    encoder.start();
    encoder.setRepeat(0);
    encoder.setDelay(70);
    encoder.setQuality(10);

    for (let frame = 0; frame < frames; frame++) {
        ctx.clearRect(0, 0, width, height);

        // Draw profile picture
        ctx.drawImage(avatar, 0, 0, width, height);

        // Draw flying tomatoes
        for (let i = 0; i < 5; i++) {
            const progress = (frame / frames + i / 5) % 1;

            const x = -60 + progress * 650;
            const y = 60 + i * 95 +
                Math.sin(progress * Math.PI * 5 + i) * 35;

            const size = 22;

            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(progress * Math.PI * 8);

            // Tomato
            ctx.fillStyle = '#ed2020';
            ctx.beginPath();
            ctx.ellipse(0, 0, size, size * 0.85, 0, 0,
                Math.PI * 2);
            ctx.fill();

            // Tomato shine
            ctx.fillStyle = '#ff7777';
            ctx.beginPath();
            ctx.arc(-7, -7, 5, 0, Math.PI * 2);
            ctx.fill();

            // Green leaves
            ctx.fillStyle = '#238b28';
            ctx.beginPath();
            ctx.moveTo(0, -size + 3);
            ctx.lineTo(-10, -size - 12);
            ctx.lineTo(0, -size - 5);
            ctx.lineTo(10, -size - 12);
            ctx.lineTo(5, -size + 3);
            ctx.fill();

            ctx.restore();
        }

        encoder.addFrame(ctx);
    }

    encoder.finish();

    await finished(output);

    return filePath;
}

client.once(Events.ClientReady, readyClient => {
    console.log(`🍅 Logged in as ${readyClient.user.tag}`);
    console.log('🍅 Tomato bot is ready!');
});

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'tomato') return;

    const target = interaction.options.getUser('user');

    await interaction.deferReply();

    let filePath;

    try {
        const avatarURL = target.displayAvatarURL({
            extension: 'png',
            size: 512
        });

        console.log(`Making tomato GIF for ${target.username}...`);

        filePath = await makeTomatoGIF(avatarURL);

        const attachment = new AttachmentBuilder(filePath, {
            name: 'tomato-attack.gif'
        });

        await interaction.editReply({
            content: `🍅 **${target.username} HAS BEEN TOMATO'D!** 🍅`,
            files: [attachment]
        });

        console.log(`Successfully tomato'd ${target.username}!`);

    } catch (error) {
        console.error('GIF generation error:', error);

        await interaction.editReply({
            content: '🍅 Something went wrong making the tomato GIF. Check the Railway logs!'
        }).catch(console.error);

    } finally {
        if (filePath && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }
});

async function start() {
    try {
        await registerCommand();
        await client.login(TOKEN);
    } catch (error) {
        console.error('Bot startup failed:', error);
        process.exit(1);
    }
}

start();
