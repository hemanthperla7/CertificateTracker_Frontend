import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';

const COLORS = ['#22C55E', '#F59E0B', '#EF4444', '#38BDF8'];

export default function AdminStatusChart({ pieData }) {
    return (
        <>
            <ResponsiveContainer width={200} height={200}>
                <PieChart>
                    <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        dataKey="value"
                        paddingAngle={2}
                    >
                        {pieData.map((entry, index) => (
                            <Cell key={entry.name} fill={COLORS[index]} />
                        ))}
                    </Pie>
                    <Tooltip />
                </PieChart>
            </ResponsiveContainer>
            <div className="chart-center-text">Total</div>
            <div className="chart-legend">
                {pieData.map((d, i) => (
                    <div key={d.name} className="legend-row">
                        <span className="legend-dot" style={{ background: COLORS[i] }} />
                        <span className="legend-name">{d.name}</span>
                        <span className="legend-val">{d.value}</span>
                    </div>
                ))}
            </div>
        </>
    );
}
