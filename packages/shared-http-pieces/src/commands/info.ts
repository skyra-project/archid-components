import { cpus, uptime, type CpuInfo } from 'node:os';
import { EmbedBuilder, time, TimestampStyles } from '@discordjs/builders';
import { Command, container, RegisterCommand } from '@skyra/http-framework';
import { applyLocalizedBuilder, getSupportedUserLanguageT, type LocaleTFunction } from '@skyra/http-framework-i18n';
import {
	ButtonStyle,
	ComponentType,
	MessageFlags,
	type APIActionRowComponent,
	type APIComponentInMessageActionRow,
	type APIEmbedField
} from 'discord-api-types/v10';
import { LanguageKeys } from '../lib/i18n/LanguageKeys.js';
import { getInvite, getRepository } from '../lib/information.js';

@RegisterCommand((builder) => applyLocalizedBuilder(builder, 'commands/shared:info'))
export class SharedCommand extends Command {
	public override chatInputRun(interaction: Command.ChatInputInteraction) {
		const t = getSupportedUserLanguageT(interaction);
		const embed = new EmbedBuilder()
			.setDescription(t(LanguageKeys.Commands.Shared.InfoEmbedDescription))
			.addFields(this.getUptimeStatistics(t), this.getServerUsageStatistics(t));
		const components = this.getComponents(t);

		return interaction.reply({ embeds: [embed.toJSON()], components, flags: MessageFlags.Ephemeral });
	}

	private getUptimeStatistics(t: LocaleTFunction): APIEmbedField {
		const now = Date.now();
		const nowSeconds = Math.round(now / 1000);

		return {
			name: t(LanguageKeys.Commands.Shared.InfoFieldUptimeTitle),
			value: t(LanguageKeys.Commands.Shared.InfoFieldUptimeValue, {
				host: time(Math.round(nowSeconds - uptime()), TimestampStyles.RelativeTime),
				client: time(Math.round(nowSeconds - process.uptime()), TimestampStyles.RelativeTime)
			})
		};
	}

	private getServerUsageStatistics(t: LocaleTFunction): APIEmbedField {
		const usage = process.memoryUsage();

		return {
			name: t(LanguageKeys.Commands.Shared.InfoFieldServerUsageTitle),
			value: t(LanguageKeys.Commands.Shared.InfoFieldServerUsageValue, {
				cpu: cpus().map(SharedCommand.formatCpuInfo.bind(null)).join(' | '),
				heapUsed: (usage.heapUsed / 1048576).toLocaleString(t.lng, { maximumFractionDigits: 2 }),
				heapTotal: (usage.heapTotal / 1048576).toLocaleString(t.lng, { maximumFractionDigits: 2 })
			})
		};
	}

	private getComponents(t: LocaleTFunction) {
		const url = getInvite();
		const support = this.getSupportComponent(t);
		const github = this.getGitHubComponent(t);
		const donate = this.getDonateComponent(t);
		const data = url
			? [this.getActionRow(support, this.getInviteComponent(t, url)), this.getActionRow(github, donate)]
			: [this.getActionRow(support, github, donate)];

		return data;
	}

	private getActionRow(...components: APIComponentInMessageActionRow[]): APIActionRowComponent<APIComponentInMessageActionRow> {
		return { type: ComponentType.ActionRow, components };
	}

	private getSupportComponent(t: LocaleTFunction): APIComponentInMessageActionRow {
		return {
			type: ComponentType.Button,
			style: ButtonStyle.Link,
			label: t(LanguageKeys.Commands.Shared.InfoButtonSupport),
			emoji: { name: '🆘' },
			url: 'https://discord.gg/6gakFR2'
		};
	}

	private getInviteComponent(t: LocaleTFunction, url: string): APIComponentInMessageActionRow {
		return {
			type: ComponentType.Button,
			style: ButtonStyle.Link,
			label: t(LanguageKeys.Commands.Shared.InfoButtonInvite),
			emoji: { name: '🎉' },
			url
		};
	}

	private getGitHubComponent(t: LocaleTFunction): APIComponentInMessageActionRow {
		return {
			type: ComponentType.Button,
			style: ButtonStyle.Link,
			label: t(LanguageKeys.Commands.Shared.InfoButtonGitHub),
			emoji: { id: '950888087188283422', name: 'github2' },
			url: getRepository()
		};
	}

	private getDonateComponent(t: LocaleTFunction): APIComponentInMessageActionRow {
		return {
			type: ComponentType.Button,
			style: ButtonStyle.Link,
			label: t(LanguageKeys.Commands.Shared.InfoButtonDonate),
			emoji: { name: '🧡' },
			url: 'https://donate.skyra.pw'
		};
	}

	private static formatCpuInfo({ times }: CpuInfo) {
		return `${Math.round(((times.user + times.nice + times.sys + times.irq) / times.idle) * 10000) / 100}%`;
	}
}

void container.stores.loadPiece({ name: 'info', piece: SharedCommand, store: 'commands' });
